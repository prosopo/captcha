// Copyright 2021-2026 Prosopo (UK) Ltd.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { hexToU8a } from "@polkadot/util/hex";
import { isHex } from "@polkadot/util/is";
import { ProsopoError } from "@prosopo/common";
import type { Logger } from "@prosopo/logger";
import {
	type IIPValidation,
	type IIPValidationRules,
	type IPAddress,
	type IPComparisonResult,
	type IPValidateCondition,
	IPValidationAction,
	type ScheduledTaskNames,
	ScheduledTaskStatus,
	ipValidationReputationScoreThresholdDefault,
} from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";
import type { IIpInfoService } from "@prosopo/types-env";
import { at } from "@prosopo/util";
import {
	CLOCK_SKEW_LEEWAY_SECONDS,
	decodeAddress,
	encodeAddress,
} from "@prosopo/util-crypto";
import { Address4, Address6 } from "ip-address";
import { compareIPs } from "./services/ipComparison.js";

export function encodeStringAddress(address: string) {
	try {
		return encodeAddress(
			isHex(address) ? hexToU8a(address) : decodeAddress(address),
		);
	} catch (err) {
		throw new ProsopoError({
			code: "INVALID_DATA",
			errorSite: "PROV-77",
			message: "Failed to encode invalid address",
			context: { address },
		});
	}
}

export function shuffleArray<T>(array: T[]): T[] {
	for (let arrayIndex = array.length - 1; arrayIndex > 0; arrayIndex--) {
		const randIndex = Math.floor(Math.random() * (arrayIndex + 1));
		const tmp = at(array, randIndex);
		array[randIndex] = at(array, arrayIndex);
		array[arrayIndex] = tmp;
	}
	return array;
}

/**
 * Check if there is a scheduled task running.
 * If the scheduled task is running and not completed, return true.
 * If the scheduled task is running and completed, return false.
 * Otherwise, the scheduled task is not running, return false.
 */
export async function checkIfTaskIsRunning(
	taskName: ScheduledTaskNames,
	db: IProviderDatabase,
): Promise<boolean> {
	const runningTask = await db.getLastScheduledTaskStatus(
		taskName,
		ScheduledTaskStatus.Running,
	);
	// The start time was written by whichever provider started the task, so allow
	// for that machine's clock being behind ours: the lock must not lapse early.
	const twoMinutesAgo =
		new Date().getTime() - 1000 * 60 * 2 - CLOCK_SKEW_LEEWAY_SECONDS * 1000;
	// If the task is running and the task was started within the last 2 minutes
	// Temporary: the 2-minute window stops failed tasks blocking the next run (https://github.com/prosopo/captcha/issues/3715)
	if (runningTask && runningTask.datetime.getTime() > twoMinutesAgo) {
		const completedTask = await db.getScheduledTaskStatus(
			// Mongoose 8's Document._id defaults to `unknown`; the schema stores
			// an ObjectId, and the sibling API expects one. Narrow at the call
			// site rather than annotating every ScheduledTaskRecord consumer.
			runningTask._id as import("mongoose").Types.ObjectId,
			ScheduledTaskStatus.Completed,
		);
		return !completedTask;
	}
	return false;
}

export const getIPAddress = (ipAddressString: string): IPAddress => {
	try {
		try {
			return new Address4(ipAddressString);
		} catch (e) {
			return new Address6(ipAddressString);
		}
	} catch (e) {
		throw new ProsopoError({ code: "INVALID_IP", errorSite: "PROV-78" });
	}
};

// Unwraps an IPv4-mapped IPv6 address (::ffff:a.b.c.d) to its IPv4 form, so
// both sides of a comparison are judged in the same family.
const unmapIpv4 = (address: IPAddress): IPAddress =>
	"address4" in address && address.address4 ? address.address4 : address;

/**
 * Returns the address family of an IP string, or undefined when it does not
 * parse. IPv4-mapped IPv6 addresses count as IPv4.
 */
export const getIpFamily = (ip: string): 4 | 6 | undefined => {
	try {
		return unmapIpv4(getIPAddress(ip)).v4 ? 4 : 6;
	} catch {
		return undefined;
	}
};

// Prefix lengths inside which two addresses are treated as one subscriber's
// network. An IPv6 host rotates its privacy addresses inside its /64, and
// carrier NAT pools hand a user neighbouring IPv4 addresses from one /24.
const SAME_NETWORK_PREFIX_V4 = 24;
const SAME_NETWORK_PREFIX_V6 = 64;

/**
 * True when two addresses are in the same family and share a /24 (IPv4) or
 * /64 (IPv6). Such a pair is one user on one network, not a relayed token.
 */
export const isSameSubscriberNetwork = (
	first: IPAddress,
	second: IPAddress,
): boolean => {
	const a = unmapIpv4(first);
	const b = unmapIpv4(second);
	if (a.v4 !== b.v4) {
		return false;
	}
	const prefix = a.v4 ? SAME_NETWORK_PREFIX_V4 : SAME_NETWORK_PREFIX_V6;
	return a.mask(prefix) === b.mask(prefix);
};

/** Names the subscriber network `isSameSubscriberNetwork` groups an address into. */
export const subscriberNetwork = (address: IPAddress): string => {
	const a = unmapIpv4(address);
	return a.v4
		? `4:${a.mask(SAME_NETWORK_PREFIX_V4)}`
		: `6:${a.mask(SAME_NETWORK_PREFIX_V6)}`;
};

export const getIPAddressFromBigInt = (ipAddressBigInt: bigint): IPAddress => {
	try {
		if (ipAddressBigInt > 4228250626n) {
			return Address6.fromBigInt(BigInt(ipAddressBigInt));
		}
		return Address4.fromBigInt(BigInt(ipAddressBigInt));
	} catch (e) {
		throw new ProsopoError({ code: "INVALID_IP", errorSite: "PROV-79" });
	}
};

/**
 * Validates that the provided IP address matches the challenge record's IP address
 * @param ip - The IP address string to validate
 * @param challengeIpAddress - The IP address from the challenge record
 * @param logger - Logger instance for debug messages
 * @returns Object with validation result and optional error message
 */
export const validateIpAddress = (
	ip: string | undefined,
	challengeIpAddress: IPAddress,
	logger: Logger,
): { isValid: boolean; errorMessage?: string } => {
	if (!ip) {
		return { isValid: true }; // IP validation is optional
	}

	let ipV4orV6Address: IPAddress;
	try {
		ipV4orV6Address = getIPAddress(ip);
		logger.info(() => ({ data: { ipV4orV6Address } }));
	} catch (e) {
		const errorMessage = `Invalid IP address: ${ip}`;
		logger.info(() => ({ msg: errorMessage }));
		return { isValid: false, errorMessage };
	}

	// Make sure both IP addresses are of the same type (either both IPv4 or both IPv6)
	ipV4orV6Address =
		"address4" in ipV4orV6Address && ipV4orV6Address.address4
			? ipV4orV6Address.address4
			: ipV4orV6Address;
	challengeIpAddress =
		"address4" in challengeIpAddress && challengeIpAddress.address4
			? challengeIpAddress.address4
			: challengeIpAddress;

	if (ipV4orV6Address.v4 && !challengeIpAddress.v4) {
		challengeIpAddress = new Address4(
			(<Address6>challengeIpAddress).to4().correctForm(),
		);
	}

	if (challengeIpAddress.bigInt() - ipV4orV6Address.bigInt() !== 0n) {
		const errorMessage = `IP address mismatch: ${challengeIpAddress.address} !== ${ipV4orV6Address.address}`;
		logger.info(() => ({
			msg: errorMessage,
			data: {
				challengeIp: challengeIpAddress.address,
				providedIp: ipV4orV6Address.address,
			},
		}));
		return { isValid: false, errorMessage };
	}

	return { isValid: true };
};

/**
 * Evaluates IP validation rules based on IP comparison results
 * @param comparison - IP comparison results from compareIPs
 * @param rules - IP validation rules configuration
 * @param logger - Logger instance
 * @returns Validation result with action to take
 */
export const evaluateIpValidationRules = (
	comparison: IPComparisonResult,
	rules: IIPValidationRules,
	logger: Logger,
): {
	action: IPValidationAction;
	errorMessage?: string;
	shouldFlag?: boolean;
} => {
	// Early return if no comparison data is provided
	if (!comparison.comparison) {
		return { action: IPValidationAction.Allow };
	}

	const conditions: IPValidateCondition[] = [];
	const rejectActions = Object.values(rules.actions).filter(
		(action) => action === IPValidationAction.Reject,
	);

	// Apply country-specific overrides if they exist
	const ip1Country = comparison.comparison.ip1Details?.country;
	const ip2Country = comparison.comparison.ip2Details?.country;
	const ip1CountryCode = comparison.comparison.ip1Details?.countryCode;
	const ip2CountryCode = comparison.comparison.ip2Details?.countryCode;
	let effectiveRules = rules;
	let countryOverride: undefined | IIPValidation = undefined;
	if (ip1CountryCode && rules.countryOverrides?.[ip1CountryCode]) {
		countryOverride = rules.countryOverrides[ip1CountryCode];
	}
	if (ip2CountryCode && rules.countryOverrides?.[ip2CountryCode]) {
		countryOverride = rules.countryOverrides[ip2CountryCode];
	}
	if (countryOverride) {
		effectiveRules = {
			...rules,
			actions: {
				...rules.actions,
				...countryOverride.actions,
			},
			distanceThresholdKm:
				countryOverride.distanceThresholdKm ?? rules.distanceThresholdKm,
			abuseScoreThreshold:
				countryOverride.abuseScoreThreshold ?? rules.abuseScoreThreshold,
			reputationScoreThreshold:
				countryOverride.reputationScoreThreshold ??
				rules.reputationScoreThreshold,
			requireAllConditions:
				countryOverride.requireAllConditions ?? rules.requireAllConditions,
		};
	}

	// Check for country change
	if (ip1Country !== ip2Country) {
		conditions.push({
			met: true,
			action: effectiveRules.actions.countryChangeAction,
			message: `Country changed from ${ip1Country} to ${ip2Country}`,
		});
	}

	// Same-subscriber precondition for the geo-drift rules.
	// Why: ipapi normalises `company.name` to the corporate parent, so a
	// dual-stack or CGNAT customer whose v4 and v6 legs egress through
	// different POPs of the same operator (e.g. AT&T BellSouth v4 pool +
	// AT&T Internet v6 pool) resolves to the same provider string even
	// when the underlying ASNs differ. In that case, city drift and
	// large geographic distance between the two addresses are expected.
	const ip1Provider = comparison.comparison.ip1Details?.provider;
	const ip2Provider = comparison.comparison.ip2Details?.provider;
	const ip1ConnectionType = comparison.comparison.ip1Details?.connectionType;
	const ip2ConnectionType = comparison.comparison.ip2Details?.connectionType;
	const sameTrustedProvider =
		!comparison.comparison.differentProviders &&
		!!ip1Provider &&
		ip1Provider !== "Unknown" &&
		ip1CountryCode === ip2CountryCode &&
		ip1ConnectionType !== "datacenter" &&
		ip2ConnectionType !== "datacenter";

	if (sameTrustedProvider) {
		logger.info(() => ({
			msg: "Skipping city and distance IP validation rules for same trusted provider",
			data: {
				provider: ip1Provider,
				countryCode: ip1CountryCode,
			},
		}));
	}

	// Dual-stack precondition for the ISP and geo-drift rules.
	// Why: a browser can solve over IPv4 while the site's server sees the same
	// user over IPv6, or the other way round. In some markets the two legs of
	// one home connection are run by different operators on different ASNs
	// (IPv6 is often delivered by a wholesaler over IPoE), and each leg geolocates
	// to its own operator's POP. So an IPv4/IPv6 pair inside one country, with
	// neither side a datacenter, VPN or proxy, says nothing about a token being
	// relayed. The country and reputation rules still apply.
	const ip1Family = getIpFamily(comparison.ip1);
	const ip2Family = getIpFamily(comparison.ip2);
	const dualStackSameCountry =
		!!ip1Family &&
		!!ip2Family &&
		ip1Family !== ip2Family &&
		!!ip1CountryCode &&
		ip1CountryCode === ip2CountryCode &&
		ip1ConnectionType !== "datacenter" &&
		ip2ConnectionType !== "datacenter" &&
		!comparison.comparison.anyVpnOrProxy;

	if (dualStackSameCountry) {
		logger.info(() => ({
			msg: "Skipping ISP, city and distance IP validation rules for dual-stack address pair",
			data: {
				ip1Provider,
				ip2Provider,
				countryCode: ip1CountryCode,
			},
		}));
	}

	const skipGeoDrift = sameTrustedProvider || dualStackSameCountry;

	// Check for city change
	const ip1City = comparison.comparison.ip1Details?.city;
	const ip2City = comparison.comparison.ip2Details?.city;
	if (!skipGeoDrift && ip1City !== ip2City) {
		conditions.push({
			met: true,
			action: effectiveRules.actions.cityChangeAction,
			message: `City changed from ${ip1City} to ${ip2City}`,
		});
	}

	// Check for ISP change
	if (!dualStackSameCountry && comparison.comparison.differentProviders) {
		conditions.push({
			met: true,
			action: effectiveRules.actions.ispChangeAction,
			message: `ISP changed from ${ip1Provider} to ${ip2Provider}`,
		});
	}

	// Check for distance exceed condition
	const distanceKm = comparison.comparison.distanceKm;
	if (
		!skipGeoDrift &&
		distanceKm !== undefined &&
		distanceKm > effectiveRules.distanceThresholdKm
	) {
		conditions.push({
			met: true,
			action: effectiveRules.actions.distanceExceedAction,
			message: `IP addresses are ${distanceKm.toFixed(2)}km apart (>${effectiveRules.distanceThresholdKm}km limit)`,
		});
	}

	// Both IPs count, but they are ONE rule and must contribute at most ONE
	// condition — a condition per IP double-counts against `rejectActions.length`
	// in the requireAllConditions branch below.
	// The address's reputation score. An address without a score is never
	// counted.
	const reputationScores = [
		comparison.comparison.ip2Details?.reputationScore,
		comparison.comparison.ip1Details?.reputationScore,
	].filter((score): score is number => score !== undefined);
	const worstReputationScore =
		reputationScores.length > 0 ? Math.max(...reputationScores) : undefined;
	const reputationScoreThreshold =
		effectiveRules.reputationScoreThreshold ??
		ipValidationReputationScoreThresholdDefault;
	if (
		worstReputationScore !== undefined &&
		worstReputationScore >= reputationScoreThreshold
	) {
		conditions.push({
			met: true,
			action: effectiveRules.actions.abuseScoreExceedAction,
			message: `Reputation score ${worstReputationScore.toFixed(4)} is at or above threshold ${reputationScoreThreshold}`,
		});
	}

	// If no conditions are met, allow
	if (conditions.length === 0) {
		return { action: IPValidationAction.Allow };
	}

	const errorMessages: string[] = [];
	let finalAction = IPValidationAction.Allow;
	let shouldFlag = false;

	// Determine action based on requireAllConditions flag
	if (effectiveRules.requireAllConditions) {
		// Apply AND logic: all reject actions must be met to reject
		const rejectConditions = conditions.filter(
			(c) => c.action === IPValidationAction.Reject,
		);

		// If at least as many reject conditions as reject actions exist, we reject
		if (
			rejectConditions.length > 0 &&
			rejectConditions.length >= rejectActions.length
		) {
			finalAction = IPValidationAction.Reject;
		}

		// Collect error messages for all reject/flag conditions
		for (const condition of conditions) {
			if (
				condition.action === IPValidationAction.Reject ||
				condition.action === IPValidationAction.Flag
			) {
				errorMessages.push(condition.message);
			}
		}
	} else {
		// Apply OR logic: the first reject condition triggers rejection
		for (const condition of conditions) {
			if (condition.action === IPValidationAction.Reject) {
				finalAction = IPValidationAction.Reject;
				errorMessages.push(condition.message);
				break; // Reject is the most restrictive, no need to check further
			}
			if (condition.action === IPValidationAction.Flag) {
				finalAction = IPValidationAction.Flag;
				shouldFlag = true;
			}
			errorMessages.push(condition.message);
		}
	}

	logger.info(() => ({
		msg: `IP validation rules evaluated: ${finalAction}`,
		data: {
			conditions,
			finalAction,
			requireAllConditions: effectiveRules.requireAllConditions,
		},
	}));

	// Return the evaluation result
	return {
		action: finalAction,
		errorMessage:
			errorMessages.length > 0 ? errorMessages.join("; ") : undefined,
		shouldFlag,
	};
};

/**
 * @param ip - The IP address string to validate
 * @param challengeIpAddress - The IP address from the challenge record
 * @param logger - Logger instance for debug messages
 * @param ipInfoService - IP info service for local lookups
 * @param ipValidationRules - IP validation rules configuration
 * @returns Object with validation result, optional error message, and distance info
 */
export const deepValidateIpAddress = async ({
	ip,
	challengeIpAddress,
	logger,
	ipInfoService,
	ipValidationRules,
	dnsPeerIp,
}: {
	ip: string;
	challengeIpAddress: IPAddress;
	logger: Logger;
	ipInfoService: IIpInfoService;
	ipValidationRules?: IIPValidationRules;
	dnsPeerIp?: string;
}): Promise<{
	isValid: boolean;
	errorMessage?: string;
	distanceKm?: number;
	shouldFlag?: boolean;
}> => {
	const log = logger.with({
		challengeIp: challengeIpAddress.address,
		providedIp: ip,
	});
	if (
		ipValidationRules?.forceConsistentIp === true &&
		dnsPeerIp &&
		dnsPeerIp !== ip
	) {
		logger.info(() => ({
			msg: "IP validation failed - dnsEvent.peerIp does not match client IP",
			data: { clientIp: ip, dnsPeerIp },
		}));
		return {
			isValid: false,
			errorMessage: `Client IP ${ip} does not match dnsEvent.peerIp ${dnsPeerIp}`,
		};
	}

	const standardValidation = validateIpAddress(ip, challengeIpAddress, logger);
	if (!standardValidation.isValid) {
		// Check if this is a format error or a mismatch
		if (standardValidation.errorMessage?.includes("Invalid IP address")) {
			// Format error - return the error
			return standardValidation;
		}
		// IP mismatch - continue to distance checking if not forcing consistent IPs
		if (ipValidationRules?.forceConsistentIp === true) {
			log.info(() => ({
				msg: "IP validation failed - forceConsistentIp is true",
			}));
			return {
				isValid: false,
				errorMessage: standardValidation.errorMessage,
			};
		}
		// A neighbouring address on the same network is the same user (IPv6
		// privacy address rotation, carrier NAT pools), so treat it as a match.
		// Without this, any rotation on an address whose reputation score is at
		// or above the threshold is rejected.
		if (isSameSubscriberNetwork(getIPAddress(ip), challengeIpAddress)) {
			log.info(() => ({
				msg: "IP addresses differ but share a subscriber network prefix",
			}));
			return { isValid: true };
		}
	} else {
		// IPs match exactly - return valid without distance checking
		return { isValid: true };
	}

	// Both IPs valid but different -> check distance
	try {
		const challengeIpString = challengeIpAddress.address;
		const comparison = await compareIPs(challengeIpString, ip, ipInfoService);

		if ("error" in comparison) {
			log.error(() => ({
				msg: "Failed to get IP distance comparison",
				data: {
					error: comparison.error,
					// The per-IP reasons are what separate "this IP isn't in the
					// database" from "the ipinfo sidecar is down". Without them
					// the top-level "Failed to lookup both IP addresses" is
					// unactionable and the cause has to be chased by hand on the
					// host.
					ip1Error: comparison.ip1Error,
					ip2Error: comparison.ip2Error,
				},
			}));
			// If we can't do distance comparison and IPs don't match exactly, be strict
			return {
				isValid: true,
				errorMessage: "Could not determine IP distance",
			};
		}

		if (comparison.ipsMatch) {
			return { isValid: true };
		}

		const distanceKm = comparison.comparison?.distanceKm;

		// If no validation rules provided, use legacy logic (1000km threshold)
		if (!ipValidationRules) {
			log.info(() => ({
				msg: "No IP validation rules provided, using legacy logic",
				data: {
					distanceKm: distanceKm,
				},
			}));
			// Legacy distance > 1000km -> fail and log
			if (distanceKm !== undefined && distanceKm > 1000) {
				const errorMessage = `IP addresses are too far apart: ${distanceKm.toFixed(2)}km (>1000km limit)`;
				log.info(() => ({
					msg: "IP validation failed - distance too great",
					data: {
						distanceKm: distanceKm,
						comparison: comparison.comparison,
					},
				}));
				return {
					isValid: false,
					errorMessage,
					distanceKm,
				};
			}

			// Legacy distance <= 1000km -> allow flag
			log.info(() => ({
				msg: "IP addresses differ but within acceptable distance",
				data: {
					distanceKm: distanceKm,
					comparison: comparison.comparison,
				},
			}));

			return {
				isValid: true,
				distanceKm,
				shouldFlag: true,
			};
		}

		// Use configurable validation rules
		const ruleEvaluation = evaluateIpValidationRules(
			comparison,
			ipValidationRules,
			logger,
		);

		switch (ruleEvaluation.action) {
			case IPValidationAction.Reject:
				return {
					isValid: false,
					errorMessage: ruleEvaluation.errorMessage,
					distanceKm,
				};
			case IPValidationAction.Flag:
				return {
					isValid: true,
					distanceKm,
					shouldFlag: true,
					errorMessage: ruleEvaluation.errorMessage,
				};
			default:
				return {
					isValid: true,
					distanceKm,
				};
		}
	} catch (error) {
		log.error(() => ({
			msg: "Error during IP distance validation",
			err: error,
		}));
		// Something weird going on -> allow but flag
		return {
			isValid: true,
			shouldFlag: true,
			errorMessage: "IP distance validation error",
		};
	}
};
