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

import { stringToHex, u8aToHex } from "@polkadot/util";
import { ProsopoError } from "@prosopo/common";
import { mergeSubmitDetectorData } from "@prosopo/database";
import {
	CaptchaType,
	DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT,
	DecisionMachineDecision,
	type DecisionMachineInput,
	isInteractiveCaptchaType,
	resolveVerifiedTimeout,
} from "@prosopo/types";
import {
	ApiParams,
	type BehavioralDataPacked,
	type CaptchaResult,
	CaptchaStatus,
	type ClientMetaData,
	type DecisionMachineBehavioralDataPacked,
	type FingerprintSummaryStored,
	FrictionlessReason,
	type IPAddress,
	type InputBatch,
	POW_SEPARATOR,
	type PoWCaptcha,
	type PoWChallengeId,
	ResultReason,
	type RoutingMachineBaseline,
	type RoutingMachineOutput,
	type RoutingMachineRawSignals,
	type Session,
	SimdReadingsStage,
	type Tier,
	isBlockingCaptchaResult,
	isInputBatch,
	trimBatch,
} from "@prosopo/types";
import type { PoWCaptchaRecord } from "@prosopo/types-database";
import { describeMatchedRule } from "@prosopo/user-access-policy";
import {
	assertCoordsSafe,
	at,
	extractData,
	parseInteger,
	verifyRecency,
} from "@prosopo/util";
import { rawTlsSignalsFromRecord } from "../../api/rawTlsSignalsMiddleware.js";
import {
	getCompositeIpAddress,
	getIpAddressFromComposite,
	isSameIpOrigin,
} from "../../compositeIpAddress.js";
import { deepValidateIpAddress } from "../../util.js";
import {
	type UsageCounters,
	buildAllWindowIncrements,
} from "../../util/usageCounters.js";
import {
	isClientSessionMismatch,
	toStoredClientMetaData,
} from "../../utils/clientMetaData.js";
import {
	type DeviceInputs,
	type DeviceVerdict,
	deriveDevice,
	deriveTrafficPolicies,
	solveDeviceSignals,
} from "../../utils/devicePlatform.js";
import { storedBehaviour } from "../../utils/storedBehaviour.js";
import { CaptchaManager, type CaptchaManagerDeps } from "../captchaManager.js";
import { DecisionMachineRunner } from "../decisionMachine/decisionMachineRunner.js";
import {
	computeDnsAsymmetry,
	enrichDnsEvent,
	getIpInfoAsn,
} from "../dnsEvent/enrichDnsEvent.js";
import { computeFrictionlessScore } from "../frictionless/frictionlessTasksUtils.js";
import {
	type RoutingContext,
	applyRouter,
} from "../frictionless/routingMachine.js";
import {
	ESCALATED_RESULT,
	sessionRoutingSignals,
} from "../postSolveRouting.js";
import type { ServerVerifyCaptchaSolutionArgs } from "../serverVerifyArgs.js";
import { mergeShadowRules } from "../shadowRules.js";
import { solvedOnHostname } from "../solvedOnHostname.js";
import {
	evaluateEmailSpamRules,
	normaliseEmailForMatching,
} from "../spam/evaluateEmailSpamRules.js";
import { BackgroundWrites } from "./backgroundWrites.js";
import {
	checkPowSignature,
	isCoordsAllZero,
	validateSolution,
} from "./powTasksUtils.js";

/**
 * Request-side data the handler can supply for the post-pow routing pass.
 * Score, dapp/user account, and behavioural data are filled in by
 * `verifyPowCaptchaSolution` once the challenge record and decrypted
 * behavioural payload are in hand.
 */
export interface PostPowRoutingContext {
	tier?: Tier;
	ip: string;
	countryCode?: string;
	// The submit request's half of the device inputs. The session supplies
	// `webView` and the decrypted solve supplies `solve`.
	device: Omit<DeviceInputs, "webView" | "solve">;
	raw: Omit<RoutingMachineRawSignals, "behavioralDataPacked">;
}

export type VerifyPowCaptchaSolutionResult = {
	verified: boolean;
	routingOutput?: RoutingMachineOutput;
	// The verdict routing ran on, for sizing whatever the solve escalates to.
	device?: DeviceVerdict;
	// The solve was stored as escalated; the caller stands it with
	// `standEscalatedSolve` if no escalation is served.
	escalationRecorded?: boolean;
};

const DEFAULT_POW_DIFFICULTY = 4;

const verifyOutcomeWrites = new BackgroundWrites(500);

export interface PowSolutionSubmission {
	challenge: PoWChallengeId;
	providerChallengeSignature: string;
	/** The value the user found that satisfies the PoW challenge. */
	nonce: number;
	/** Milliseconds the user had to submit after the challenge was issued. */
	timeout: number;
	userTimestampSignature: string;
	ipAddress: IPAddress;
	behavioralData?: string;
	salt?: string;
	simdReadings?: string;
	clientMetaData?: ClientMetaData;
	fingerprintSummary?: FingerprintSummaryStored;
}

export class PowCaptchaManager extends CaptchaManager {
	POW_SEPARATOR: string;
	private decisionMachineRunner: DecisionMachineRunner;
	private readonly usageCounters: UsageCounters | null;
	private postPowContext?: PostPowRoutingContext;

	constructor({
		usageCounters,
		...deps
	}: CaptchaManagerDeps & { usageCounters?: UsageCounters | null }) {
		super(deps);
		const { db } = deps;
		this.POW_SEPARATOR = POW_SEPARATOR;
		this.decisionMachineRunner = new DecisionMachineRunner(db);
		this.usageCounters = usageCounters ?? null;
	}

	/**
	 * Provide the request-side data needed to run the post-pow routing pass
	 * inside `verifyPowCaptchaSolution`. When unset, the routing pass is
	 * skipped and verification behaves exactly as before.
	 */
	setPostPowContext(ctx: PostPowRoutingContext): void {
		this.postPowContext = ctx;
	}

	/**
	 * @description Generates a PoW Captcha for a given user and dapp
	 *
	 * @param {string} userAccount - user that is solving the captcha
	 * @param {string} dappAccount - dapp that is requesting the captcha
	 * @param origin - not currently used
	 * @param powDifficulty
	 */
	async getPowCaptchaChallenge(
		userAccount: string,
		dappAccount: string,
		origin: string,
		powDifficulty?: number,
	): Promise<PoWCaptcha> {
		const difficulty = powDifficulty || DEFAULT_POW_DIFFICULTY;
		const requestedAtTimestamp = Date.now();

		// Create nonce for the challenge
		const nonce = Math.floor(Math.random() * 1000000);

		// Use blockhash, userAccount and dappAccount for string for challenge
		const challenge: PoWChallengeId = `${requestedAtTimestamp}___${userAccount}___${dappAccount}___${nonce}`;
		const challengeSignature = u8aToHex(this.pair.sign(stringToHex(challenge)));
		return {
			challenge,
			difficulty,
			providerSignature: challengeSignature,
			requestedAtTimestamp,
		};
	}

	/**
	 * @description Verifies a PoW Captcha for a given user and dapp
	 */
	async verifyPowCaptchaSolution({
		challenge,
		providerChallengeSignature,
		nonce,
		timeout,
		userTimestampSignature,
		ipAddress,
		behavioralData,
		salt,
		simdReadings,
		clientMetaData,
		fingerprintSummary,
	}: PowSolutionSubmission): Promise<VerifyPowCaptchaSolutionResult> {
		// Check signatures before doing DB reads to avoid unnecessary network connections
		checkPowSignature(
			challenge,
			providerChallengeSignature,
			this.pair.address,
			ApiParams.challenge,
		);

		const challengeSplit = challenge.split(this.POW_SEPARATOR);
		// The challenge is provider-signed, so this only fails if the format
		// changes; parseInt would turn that into NaN and a confusing signature
		// error instead.
		const timestampResult = parseInteger(at(challengeSplit, 0), { min: 0 });
		if (!timestampResult.ok) {
			throw new ProsopoError({
				code: "INVALID_TIMESTAMP",
				errorSite: "PROV-96",
				cause: timestampResult.error,
				context: {
					failedFuncName: this.verifyPowCaptchaSolution.name,
					challenge,
				},
			});
		}
		const timestamp = timestampResult.value;
		const userAccount = at(challengeSplit, 1);

		checkPowSignature(
			timestamp.toString(),
			userTimestampSignature,
			userAccount,
			ApiParams.timestamp,
		);

		const challengeRecord =
			await this.db.getPowCaptchaRecordByChallenge(challenge);

		if (!challengeRecord) {
			this.logger.debug(() => ({
				msg: `No record of this challenge: ${challenge}`,
			}));
			// no record of this challenge
			return { verified: false };
		}

		// Single-use challenge. The read is a cheap early exit; the claim is
		// the guard, so of several concurrent submits only one is graded.
		if (
			challengeRecord.userSubmitted ||
			!(await this.db.claimPowCaptchaSubmission(challenge))
		) {
			this.logger.debug(() => ({
				msg: `Challenge already submitted: ${challenge}`,
			}));
			return { verified: false };
		}

		const difficulty = challengeRecord.difficulty;

		// Extract coordinates from salt if provided. Invalid salt input
		// disapproves the request rather than persisting partial data.
		let coords: [number, number][][] | undefined;
		let saltDecodeError: unknown;
		if (salt) {
			try {
				const extractedData = extractData(salt);
				if (extractedData.length >= 2) {
					const built: [number, number][][] = [
						[[extractedData[0], extractedData[1]] as [number, number]],
					];
					assertCoordsSafe(built, "coords");
					coords = built;
				}
			} catch (error) {
				saltDecodeError = error;
				this.logger.warn(() => ({
					msg: "Failed to extract coordinates from salt",
					error,
					salt,
				}));
			}
		}

		if (saltDecodeError) {
			const badSaltResult = {
				status: CaptchaStatus.disapproved,
				reason: ResultReason.CAPTCHA_INVALID_SALT,
			};
			const writePromises: Promise<void>[] = [
				this.db.updatePowCaptchaRecordResult({
					challenge,
					result: badSaltResult,
					serverChecked: false,
					userSubmitted: true,
					userSignature: userTimestampSignature,
				}),
			];
			if (challengeRecord.sessionId) {
				writePromises.push(
					this.updateSessionRecordWithCache(challengeRecord.sessionId, {
						userSubmitted: true,
						result: badSaltResult,
						// Stamp `blocked=true` so downstream aggregations (portal
						// Overview, audit search, etc.) can key off a single
						// field without re-deriving from result.status /
						// result.reason. See `isBlockingCaptchaResult`.
						...(isBlockingCaptchaResult(CaptchaType.pow, badSaltResult) && {
							blocked: true,
						}),
					}),
				);
			}
			await Promise.all(writePromises);
			return { verified: false };
		}

		if (!verifyRecency(challenge, timeout)) {
			const timeoutResult = {
				status: CaptchaStatus.disapproved,
				reason: ResultReason.CAPTCHA_INVALID_TIMESTAMP,
			};
			// Write pow record and session update in parallel
			const writePromises: Promise<void>[] = [
				this.db.updatePowCaptchaRecordResult({
					challenge,
					result: timeoutResult,
					serverChecked: false,
					userSubmitted: true,
					userSignature: userTimestampSignature,
					coords,
				}),
			];
			if (challengeRecord.sessionId) {
				writePromises.push(
					this.updateSessionRecordWithCache(challengeRecord.sessionId, {
						userSubmitted: true,
						result: timeoutResult,
						...(isBlockingCaptchaResult(CaptchaType.pow, timeoutResult) && {
							blocked: true,
						}),
					}),
				);
			}
			await Promise.all(writePromises);
			return { verified: false };
		}

		const correct = validateSolution(nonce, challenge, difficulty);

		let result: CaptchaResult = { status: CaptchaStatus.approved };
		if (!correct) {
			result = {
				status: CaptchaStatus.disapproved,
				reason: ResultReason.CAPTCHA_INVALID_SOLUTION,
			};
		}

		// Solved-counter writes: fire-and-forget, only on successful PoW math.
		// Runs before the decision-machine verify-phase veto so a denied
		// solution still counts as "solved" from the routing-machine's
		// perspective (the user did the work).
		if (correct && this.usageCounters) {
			const dappAccount = at(challengeSplit, 2);
			this.usageCounters.incrManyAsync(
				dappAccount,
				buildAllWindowIncrements({
					kind: "solved",
					captchaType: CaptchaType.pow,
					ip: ipAddress.address,
					userAccount,
					deviceBucket: fingerprintSummary?.bucketId,
				}),
			);
		}

		// Accumulate behavioral data for a combined write with the result update.
		// Previously this was a separate DB write; now we merge it into a single
		// updatePowCaptchaRecord call below.
		let behavioralUpdates: Partial<PoWCaptchaRecord> = {};
		// Hoisted so the post-pow routing pass (below) can feed it into the
		// routing machine. Falsy if behavioural data was absent or failed to
		// decrypt — in either case routing still runs but without this signal.
		let decryptedBehavioralDataPacked:
			| DecisionMachineBehavioralDataPacked
			| undefined;
		let decryptedInput: InputBatch | undefined;
		// Both payloads were encrypted by this session's detector pool bundle, so
		// they share one bundle lookup and decode together — see
		// decodeSubmissionPayloads.
		const decodedPayloads = await this.decodeSubmissionPayloads(
			challengeRecord.sessionId,
			{ behavioural: behavioralData, simd: simdReadings },
		);

		if (behavioralData) {
			try {
				const decryptedData = decodedPayloads.behavioural;

				if (decryptedData) {
					const dappAccount = at(challengeSplit, 2);
					// Log behavioral analytics using unpacked data counts
					this.logger?.info(() => ({
						msg: "Behavioral analysis completed",
						data: {
							userAccount,
							dappAccount,
							challenge,
							mouseEventsCount: decryptedData.collector1?.length || 0,
							touchEventsCount: decryptedData.collector2?.length || 0,
							clickEventsCount: decryptedData.collector3?.length || 0,
							scrollEventsCount: decryptedData.collector4?.length || 0,
							deviceCapability: decryptedData.deviceCapability,
							captchaResult: correct ? "passed" : "failed",
						},
					}));

					// Convert to packed format — will be written with the result update
					const packedData: BehavioralDataPacked = {
						c1: decryptedData.collector1 || [],
						c2: decryptedData.collector2 || [],
						c3: decryptedData.collector3 || [],
						c4: decryptedData.collector4 || [],
						d: decryptedData.deviceCapability,
					};

					// A solve that sent its input as a batch stores only the batch: its c1–c4
					// are worked out from it, and every reader reads the batch.
					behavioralUpdates = {
						deviceCapability: decryptedData.deviceCapability,
						...(isInputBatch(decryptedData.input)
							? { input: trimBatch(decryptedData.input) }
							: { behavioralDataPacked: packedData }),
					};
					decryptedBehavioralDataPacked = packedData;
					decryptedInput = isInputBatch(decryptedData.input)
						? decryptedData.input
						: undefined;
				}
			} catch (error) {
				this.logger?.error(() => ({
					msg: "Failed to process behavioral data",
					err: error,
				}));
				// Don't fail the captcha if behavioral analysis fails
			}
		}

		// Write behavioral data first (sequential) so it's present when
		// updatePowCaptchaRecordResult triggers centralStreamer.streamPowUpdate(),
		// which reads back the full record.
		const recordUpdates: Partial<PoWCaptchaRecord> = { ...behavioralUpdates };
		if (fingerprintSummary) {
			recordUpdates.fingerprintSummary = fingerprintSummary;
		}
		const storedClientMetaData = toStoredClientMetaData(clientMetaData);
		if (storedClientMetaData) {
			recordUpdates.clientMetaData = storedClientMetaData;
		}
		if (Object.keys(recordUpdates).length > 0) {
			await this.db.updatePowCaptchaRecord(challenge, recordUpdates);
		}

		// The result itself is written once routing has decided whether the
		// solve stands, so an escalated solve is never stored as approved.
		const recordResult = (
			finalResult: CaptchaResult,
			escalated: boolean,
		): Promise<void> =>
			this.recordPowResult({
				challenge,
				sessionId: challengeRecord.sessionId,
				result: finalResult,
				escalated,
				userSignature: userTimestampSignature,
				coords,
				clientMetaData: storedClientMetaData,
			});

		const simdWrite =
			challengeRecord.sessionId && decodedPayloads.simd
				? this.recordSessionSimdReadingsIfAbsentWithCache(
						challengeRecord.sessionId,
						decodedPayloads.simd,
						SimdReadingsStage.submit,
					)
				: Promise.resolve();

		if (!correct) {
			await Promise.all([recordResult(result, false), simdWrite]);
			return { verified: correct };
		}

		await simdWrite;

		// A verified solve that arrived without click coordinates didn't come
		// through the official widget's checkbox/salt path — every current
		// widget embeds the click position in the salt (see procaptcha-pow
		// Manager). Treat absent coords as a weak bot signal and escalate to an
		// image captcha rather than approving outright. Escalation carries the
		// originating session's risk profile forward, so it only applies when a
		// session is linked; without one buildEscalation can't mint a follow-up
		// and the solve falls through to a normal pass.
		const escalateForMissingCoords =
			!coords && Boolean(challengeRecord.sessionId);

		// A PoW challenge is bound to the account and the site key, and to
		// nothing about where the request came from — so a solved challenge can
		// be carried to any host that wants a free pass. The issuing address is
		// already on the record, so binding to it costs nothing: compare it
		// against the address submitting the solve, and escalate when they
		// differ. Not a denial — a phone handing off between towers mid-solve is
		// a real user, and should pay a picture rather than be turned away.
		const solveIp = getCompositeIpAddress(ipAddress);
		const escalateForIpChange =
			Boolean(challengeRecord.sessionId) &&
			!isSameIpOrigin(challengeRecord.ipAddress, solveIp);

		if (escalateForIpChange) {
			this.logger.info(() => ({
				msg: "PoW solve arrived from a different address than the challenge",
				data: {
					challenge,
					issuedType: challengeRecord.ipAddress.type,
					solvedType: solveIp.type,
				},
			}));
		}

		// Post-pow routing: only meaningful on a verified solution. The routing
		// machine re-examines the (now richer) signals — score from the original
		// session, decrypted behavioural data, counters — and may escalate the
		// user to an image/puzzle captcha. Returning baseline (pow) means "done".
		const routed = this.postPowContext
			? await this.runPostPowRouting({
					challengeRecord,
					challengeSplit,
					behavioralDataPacked: decryptedBehavioralDataPacked,
					input: decryptedInput,
					coords,
				})
			: undefined;
		let routingOutput = routed?.routingOutput;

		// Either signal forces at least an image escalation, unless the routing
		// machine already escalated to an interactive challenge that we would
		// keep anyway. Missing coords is reported in preference to a
		// changed address when both fire: it is the stronger statement, since
		// no legitimate widget omits them.
		if (
			(escalateForMissingCoords || escalateForIpChange) &&
			!isInteractiveCaptchaType(routingOutput?.captchaType)
		) {
			routingOutput = {
				captchaType: CaptchaType.image,
				reason: escalateForMissingCoords
					? FrictionlessReason.MISSING_COORDINATES
					: FrictionlessReason.IP_CHANGED,
			};
		}

		const escalationRecorded = isInteractiveCaptchaType(
			routingOutput?.captchaType,
		);
		await recordResult(
			escalationRecorded ? ESCALATED_RESULT : result,
			escalationRecorded,
		);

		return {
			verified: correct,
			routingOutput,
			device: routed?.device,
			escalationRecorded,
		};
	}

	/**
	 * Stands a solve that {@link verifyPowCaptchaSolution} recorded as
	 * escalated when no escalation was served after all, so its token
	 * verifies as it would have had routing not fired.
	 */
	async standEscalatedSolve(challenge: PoWChallengeId): Promise<void> {
		const record = await this.db.getPowCaptchaRecordByChallenge(challenge);
		if (!record) return;
		await this.recordPowResult({
			challenge,
			sessionId: record.sessionId,
			result: { status: CaptchaStatus.approved },
			escalated: false,
			userSignature: record.userSignature,
			coords: record.coords,
		});
	}

	private async recordPowResult({
		challenge,
		sessionId,
		result,
		escalated,
		userSignature,
		coords,
		clientMetaData,
	}: {
		challenge: PoWChallengeId;
		sessionId?: string;
		result: CaptchaResult;
		// An escalation is not a block: the user is still being challenged.
		escalated: boolean;
		userSignature?: string;
		coords?: [number, number][][];
		clientMetaData?: ClientMetaData;
	}): Promise<void> {
		const writes: Promise<void>[] = [
			this.db.updatePowCaptchaRecordResult({
				challenge,
				result,
				serverChecked: false,
				userSubmitted: true,
				userSignature,
				coords,
			}),
		];
		if (sessionId) {
			writes.push(
				this.updateSessionRecordWithCache(sessionId, {
					userSubmitted: true,
					result,
					...(!escalated &&
						isBlockingCaptchaResult(CaptchaType.pow, result) && {
							blocked: true,
						}),
					// Mirror the render-time metadata onto the session so the
					// session row carries the same clientSessionId the verify
					// call correlates against.
					...(clientMetaData && { clientMetaData }),
				}),
			);
		}
		await Promise.all(writes);
	}

	/**
	 * Resolve the originating session, build a full RoutingContext, and run the
	 * post-pow phase of the routing machine. Returns the machine's output, or
	 * undefined when prerequisites are missing (no session, no score) — in
	 * which case the caller treats the result as "no escalation".
	 */
	private async runPostPowRouting(args: {
		challengeRecord: PoWCaptchaRecord;
		challengeSplit: string[];
		behavioralDataPacked?: DecisionMachineBehavioralDataPacked;
		input?: InputBatch;
		coords?: [number, number][][];
	}): Promise<
		{ routingOutput?: RoutingMachineOutput; device: DeviceVerdict } | undefined
	> {
		if (!this.postPowContext) return undefined;

		const {
			challengeRecord,
			challengeSplit,
			behavioralDataPacked,
			input,
			coords,
		} = args;

		if (!challengeRecord.sessionId) {
			this.logger.debug(() => ({
				msg: "Skipping post-pow routing: PoW record has no linked session",
			}));
			return undefined;
		}

		const sessionRecord = await this.db.getSessionRecordBySessionId(
			challengeRecord.sessionId,
		);
		if (!sessionRecord) {
			this.logger.debug(() => ({
				msg: "Skipping post-pow routing: session record not found",
				data: { sessionId: challengeRecord.sessionId },
			}));
			return undefined;
		}

		const score = computeFrictionlessScore(sessionRecord.scoreComponents);
		const dappAccount = at(challengeSplit, 2);
		const userAccount = at(challengeSplit, 1);

		const device = deriveDevice({
			...this.postPowContext.device,
			webView: sessionRecord.webView,
			solve: solveDeviceSignals(behavioralDataPacked),
		});

		// The submission that triggered this routing may have carried detector
		// data of its own; decodeSubmissionPayloads stored it as dSubmit.
		const detectorData = sessionRecord.dSubmit
			? mergeSubmitDetectorData(sessionRecord.d, sessionRecord.dSubmit)
			: sessionRecord.d;
		const ctx: RoutingContext = {
			dappAccount,
			userAccount,
			...(this.postPowContext.tier !== undefined && {
				tier: this.postPowContext.tier,
			}),
			ip: this.postPowContext.ip,
			countryCode: this.postPowContext.countryCode,
			score,
			platform: device.platform,
			// Off the originating session — the PoW submit carries no detector
			// payload of its own.
			...(detectorData !== undefined && { d: detectorData }),
			raw: {
				...this.postPowContext.raw,
				...(behavioralDataPacked && { behavioralDataPacked }),
				...(input && { input }),
				coordsAllZero: isCoordsAllZero(coords),
				...(coords && { coords }),
				// SIMD readings are decrypted and attached to the session above
				// (decryptAndAttachSimdReadingsIfAbsent) before this re-fetch, so
				// they are available here in decoded form for the routing machine.
				...sessionRoutingSignals(sessionRecord),
			},
		};

		const baseline: RoutingMachineBaseline = {
			captchaType: CaptchaType.pow,
			powDifficulty: challengeRecord.difficulty,
		};

		const routingOutput = await applyRouter({
			runner: this.decisionMachineRunner,
			counters: this.usageCounters,
			baseline,
			ctx,
			logger: this.logger,
			phase: "postPow",
		});
		return { routingOutput, device };
	}

	/**
	 * @description Verifies a PoW Captcha for a given user and dapp. This is called by the server to verify the user's solution
	 * and update the record in the database to show that the user has solved the captcha
	 */
	async serverVerifyPowCaptchaSolution({
		dappAccount,
		challenge,
		env,
		settings: {
			verifiedTimeout,
			captchaTimeouts,
			spamEmailDomainCheckEnabled: spamEmailDomainCheckingEnabled = false,
			spamFilter,
			trafficFilter,
			storeMetadata = false,
			ipValidationRules,
			siteProfile,
			detectionRuleActions,
		},
		ip,
		email,
		clientSessionId,
		userAccessRulesStorage,
	}: ServerVerifyCaptchaSolutionArgs): Promise<{
		verified: boolean;
		score?: number;
		reason?: string;
		sessionId?: string;
		hostname?: string;
	}> {
		const timeout =
			resolveVerifiedTimeout(
				{ verifiedTimeout, captchaTimeouts },
				CaptchaType.pow,
			) ?? DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT;
		const notVerified = (
			reason: string,
			sessionId?: string,
		): { verified: false; reason: string; sessionId?: string } => ({
			verified: false,
			reason,
			...(sessionId && { sessionId }),
		});

		// Bind the challenge/dappAccount context once so every log line in this
		// method carries it without repeating the fields in each `data` block.
		const logger = this.logger.with({ challenge, dappAccount });

		const challengeRecord =
			await this.db.getPowCaptchaRecordByChallenge(challenge);

		if (!challengeRecord) {
			logger.debug(() => ({
				msg: `No record of this challenge: ${challenge}`,
			}));

			return notVerified("CAPTCHA.DAPP_USER_SOLUTION_NOT_FOUND");
		}

		if (challengeRecord.result.status !== CaptchaStatus.approved) {
			return notVerified("CAPTCHA.INVALID_SOLUTION", challengeRecord.sessionId);
		}

		if (challengeRecord.serverChecked)
			return notVerified(
				"API.USER_ALREADY_VERIFIED",
				challengeRecord.sessionId,
			);

		const challengeDappAccount = challengeRecord.dappAccount;

		if (dappAccount !== challengeDappAccount) {
			throw new ProsopoError({
				code: "SOLUTION_NOT_FOUND",
				errorSite: "PROV-74",
				message: "Dapp user solution not found",
				context: {
					failedFuncName: this.serverVerifyPowCaptchaSolution.name,
					dappAccount,
					challengeDappAccount,
				},
			});
		}

		// -- WARNING ---- WARNING ---- WARNING ---- WARNING ---- WARNING ---- WARNING ---- WARNING ---- WARNING --
		// Do not move this code down or put any other code before it. We want to drop out as early as possible if the
		// solution has already been checked by the server. Moving this code around could result in solutions being
		// re-usable.
		// The claim is conditional on the record not being checked yet, so of
		// several concurrent verifies of one token only one gets past here.
		const claimed = await this.db.markDappUserPoWCommitmentsChecked([
			challengeRecord.challenge,
		]);
		if (claimed === 0) {
			return notVerified(
				"API.USER_ALREADY_VERIFIED",
				challengeRecord.sessionId,
			);
		}
		// -- END WARNING --

		// Accumulate all pow captcha record updates in memory.
		// Instead of writing to the database after each validation check,
		// we collect updates and perform a single batch write at the end.
		// This reduces 6-11 individual writes down to 1-2 writes.
		const powRecordUpdates: Partial<PoWCaptchaRecord> = {};
		let failResult: CaptchaResult | undefined;
		let failReason: string | undefined;
		// Set only by the access-policy branch below, and stamped onto the
		// session at the end so the audit page can name the rule behind an
		// ACCESS_POLICY_BLOCK. This path is where `deferToVerify` rules land,
		// which is precisely where "why was I rejected?" is least obvious.
		let matchedRule: Session["matchedRule"];

		const submittedAt = challengeRecord.submittedAtTimestamp;
		const submitToVerifyMs =
			submittedAt instanceof Date
				? Date.now() - submittedAt.getTime()
				: Number.POSITIVE_INFINITY;
		if (submitToVerifyMs > timeout) {
			failResult = {
				status: CaptchaStatus.disapproved,
				reason: ResultReason.TIMESTAMP_TOO_OLD,
			};
			failReason = "API.TIMESTAMP_TOO_OLD";
		}

		// The site rendered the widget with a session id, so the solve has to
		// carry the same one — otherwise the token was earned in a different
		// session (or outside the widget entirely) and is being replayed here.
		// Cheap and purely local, so it runs before any I/O-bound check.
		if (
			!failResult &&
			isClientSessionMismatch(
				clientSessionId,
				challengeRecord.clientMetaData?.clientSessionId,
			)
		) {
			logger.info(() => ({
				msg: "Client session mismatch in server PoW verification",
				data: {
					hasRecordedClientSessionId: Boolean(
						challengeRecord.clientMetaData?.clientSessionId,
					),
				},
			}));
			failResult = {
				status: CaptchaStatus.disapproved,
				reason: ResultReason.CLIENT_SESSION_MISMATCH,
			};
			failReason = "API.CLIENT_SESSION_MISMATCH";
		}

		// Run alongside the checks below.
		const sessionRecordRead = challengeRecord.sessionId
			? this.getSessionRecordWithOriginFallback(challengeRecord.sessionId)
			: Promise.resolve(undefined);
		const enrichedDnsEventRead = sessionRecordRead.then((sessionRecord) =>
			enrichDnsEvent(
				sessionRecord?.dnsEvent,
				env.ipInfoService,
				ip ?? challengeRecord.ipInfo?.ip,
			),
		);
		const currentIpInfoRead =
			ip && !failResult
				? env.ipInfoService.lookup(ip)
				: Promise.resolve(undefined);
		// Avoids an unhandled rejection if a check throws before these are awaited.
		for (const read of [
			sessionRecordRead,
			enrichedDnsEventRead,
			currentIpInfoRead,
		]) {
			read.catch(() => undefined);
		}

		// Check user access policies for hard blocks
		if (!failResult && userAccessRulesStorage) {
			try {
				const blockPolicy = await this.checkForHardBlock({
					userAccessRulesStorage,
					challengeRecord,
					userAccount: challengeRecord.userAccount,
					headers: challengeRecord.headers,
					headHash: (await sessionRecordRead)?.decryptedHeadHash,
					coords: challengeRecord.coords,
					countryCode: challengeRecord.ipInfo?.isValid
						? challengeRecord.ipInfo.countryCode
						: undefined,
					asn: challengeRecord.ipInfo?.isValid
						? challengeRecord.ipInfo.asnNumber
						: undefined,
				});

				if (blockPolicy) {
					logger.info(() => ({
						msg: "User blocked by access policy in server PoW verification",
						data: {
							userAccount: challengeRecord.userAccount,
							policy: blockPolicy,
						},
					}));
					failResult = {
						status: CaptchaStatus.disapproved,
						reason: ResultReason.ACCESS_POLICY_BLOCK,
					};
					failReason = "API.ACCESS_POLICY_BLOCK";
					matchedRule = describeMatchedRule(blockPolicy);
				}
			} catch (error) {
				logger.warn(() => ({
					msg: "Failed to check user access policies in server PoW verification",
					error,
				}));
			}
		}

		// Check email domain against spam list if email is provided
		if (!failResult && email && spamEmailDomainCheckingEnabled) {
			try {
				const isSpam = await this.checkSpamEmail(email);
				if (isSpam) {
					const emailDomain = email.split("@")[1] || "unknown";
					logger.info(() => ({
						msg: "Spam email domain detected in server PoW verification",
						data: { emailDomain },
					}));
					failResult = {
						status: CaptchaStatus.disapproved,
						reason: ResultReason.SPAM_EMAIL_DOMAIN,
					};
					failReason = "API.SPAM_EMAIL_DOMAIN";
				}
			} catch (error) {
				logger.warn(() => ({
					msg: "Failed to check spam email domain in server PoW verification",
					error,
				}));
			}
		}

		// Spam filter: configurable per-site email pattern rules
		if (
			!failResult &&
			spamFilter?.enabled &&
			spamFilter.emailRules?.enabled &&
			email
		) {
			const result = evaluateEmailSpamRules(
				email,
				spamFilter.emailRules,
				logger,
			);
			if (result.isSpam) {
				logger.info(() => ({
					msg: "Spam filter rejected email in PoW verification",
					data: { reason: result.reason },
				}));
				failResult = {
					status: CaptchaStatus.disapproved,
					reason: ResultReason.SPAM_EMAIL_RULE,
				};
				failReason = "API.SPAM_EMAIL_RULE";
			}
		}

		// Per-email submission-count check — see `imgCaptchaTasks` for the
		// full rationale. Gated by `storeMetadata` because we can only
		// count records that carry `metadata.emailNormalised`, and that
		// field is only ever written when `storeMetadata` is on.
		const maxEmailSubmissionCount =
			spamFilter?.enabled && spamFilter.emailRules?.enabled
				? spamFilter.emailRules.maxEmailSubmissionCount
				: undefined;
		let emailNormalised: string | undefined;
		if (
			!failResult &&
			maxEmailSubmissionCount !== undefined &&
			email &&
			storeMetadata
		) {
			emailNormalised = normaliseEmailForMatching(email);
			if (emailNormalised) {
				try {
					const priorCount = await this.db.countCommitmentsByNormalisedEmail(
						dappAccount,
						emailNormalised,
					);
					if (priorCount >= maxEmailSubmissionCount) {
						logger.info(() => ({
							msg: "Email submission count exceeded in PoW verification",
							data: { priorCount, maxEmailSubmissionCount },
						}));
						failResult = {
							status: CaptchaStatus.disapproved,
							reason: ResultReason.SPAM_EMAIL_COUNT_EXCEEDED,
						};
						failReason = "API.SPAM_EMAIL_COUNT_EXCEEDED";
					}
				} catch (error) {
					logger.warn(() => ({
						msg: "Failed to check email submission count in PoW verification",
						error,
					}));
				}
			}
		}

		const sessionRecord = await sessionRecordRead;
		const enrichedDnsEvent = await enrichedDnsEventRead;

		if (!failResult) {
			const check = await this.resolveTrafficFilterCheck({
				recordIpInfo: challengeRecord.ipInfo,
				trafficFilter,
				currentIpInfo: await currentIpInfoRead,
				enrichedDnsEvent,
			});
			if (check.isBlocked) {
				logger.info(() => ({
					msg: "Traffic filter rejected request in PoW verification",
					data: {
						ip,
						reason: check.reason,
						dnsPeerIp: enrichedDnsEvent?.peerIp,
						dnsResolverIp: enrichedDnsEvent?.resolverIp,
						dnsPeerAsn: getIpInfoAsn(enrichedDnsEvent?.peerIpInfo),
						dnsResolverAsn: getIpInfoAsn(enrichedDnsEvent?.resolverIpInfo),
						dnsPathValid: enrichedDnsEvent?.pathValid,
					},
				}));
				failResult = {
					status: CaptchaStatus.disapproved,
					reason: check.reason,
				};
				failReason = check.reason;
			}
		}

		// Persist dapp-server-provided metadata when the site opts in.
		// Gated purely by `storeMetadata`; `emailNormalised` piggybacks
		// on the same write so the per-email submission-count check has
		// an indexed field to query against.
		if (storeMetadata && email) {
			powRecordUpdates.metadata = {
				email,
				emailNormalised: emailNormalised ?? normaliseEmailForMatching(email),
			};
		}

		// IP validation: store provided IP and validate if rules enabled
		if (!failResult && ip) {
			const challengeIpAddress = getIpAddressFromComposite(
				challengeRecord.ipAddress,
			);

			// Accumulate providedIp update instead of writing immediately
			powRecordUpdates.providedIp = getCompositeIpAddress(ip);

			if (ipValidationRules?.enabled === true) {
				const ipValidation = await deepValidateIpAddress({
					ip,
					challengeIpAddress,
					logger,
					ipInfoService: env.ipInfoService,
					ipValidationRules,
					dnsPeerIp: enrichedDnsEvent?.peerIp,
				});

				if (!ipValidation.isValid) {
					logger.error(() => ({
						msg: "IP validation failed for PoW captcha",
						data: {
							ip,
							challengeIp: challengeIpAddress.address,
							error: ipValidation.errorMessage,
							distanceKm: ipValidation.distanceKm,
						},
					}));
					failResult = {
						status: CaptchaStatus.disapproved,
						reason: ResultReason.FAILED_IP_VALIDATION,
					};
					failReason = "API.FAILED_IP_VALIDATION";
				}
			}
		}

		let score: number | undefined;
		if (sessionRecord) {
			const dnsAsymmetry = computeDnsAsymmetry(
				enrichedDnsEvent,
				challengeRecord.ipInfo,
				trafficFilter,
			);
			if (dnsAsymmetry > 0) {
				sessionRecord.scoreComponents = {
					...sessionRecord.scoreComponents,
					dnsAsymmetry,
				};
			}
			score = computeFrictionlessScore(sessionRecord?.scoreComponents);
			logger.info(() => ({
				data: {
					scoreComponents: { ...(sessionRecord?.scoreComponents || {}) },
					score,
					dnsPeerAsn: getIpInfoAsn(enrichedDnsEvent?.peerIpInfo),
					dnsResolverAsn: getIpInfoAsn(enrichedDnsEvent?.resolverIpInfo),
				},
			}));
		}

		let shadowRules: string[] | undefined;
		// Decision machine evaluation (only if no prior failures)
		if (!failResult) {
			try {
				const decisionInput: DecisionMachineInput = {
					userAccount: challengeRecord.userAccount,
					dappAccount: challengeRecord.dappAccount,
					captchaResult: "passed",
					headers: challengeRecord.headers,
					captchaType: CaptchaType.pow,
					behavioralDataPacked: storedBehaviour(challengeRecord, sessionRecord),
					...(challengeRecord.input && { input: challengeRecord.input }),
					deviceCapability: challengeRecord.deviceCapability,
					countryCode: challengeRecord.ipInfo?.isValid
						? challengeRecord.ipInfo.countryCode
						: undefined,
					ipInfo: challengeRecord.ipInfo,
					dnsEvent: enrichedDnsEvent,
					score,
					threshold: sessionRecord?.threshold,
					scoreComponents: sessionRecord?.scoreComponents,
					decryptedHeadHash: sessionRecord?.decryptedHeadHash,
					userSitekeyIpHash: sessionRecord?.userSitekeyIpHash,
					simdReadings: sessionRecord?.simdReadings,
					// Everything the detector reported for this session.
					d: sessionRecord?.d,
					frictionlessReason: sessionRecord?.reason,
					ruleType: sessionRecord?.ruleType,
					webView: sessionRecord?.webView,
					iFrame: sessionRecord?.iFrame,
					currentUrl: sessionRecord?.currentUrl,
					iframeUrl: sessionRecord?.iframeUrl,
					coords: challengeRecord.coords,
					// tcp-probe fields from the frictionless Session — the
					// middleware persists them at entry, verify surfaces them
					// so decide rules can gate on the raw TCP fingerprint.
					...rawTlsSignalsFromRecord(sessionRecord),
					webrtc: sessionRecord?.webrtc,
					webBotAuthAgent: sessionRecord?.webBotAuthAgent,
					matchedRule: sessionRecord?.matchedRule,
					// Which egress categories this site blocks. Gates the
					// egress-sensitive TCP-stack deny rules — a VPN
					// concentrator legitimately terminates the handshake, so
					// on a site that accepts VPN users the observed stack
					// says nothing about the client.
					trafficPolicies: deriveTrafficPolicies(trafficFilter),
					siteProfile,
					detectionRuleActions,
				};

				const decision = await this.decisionMachineRunner.decide(
					decisionInput,
					logger,
				);
				shadowRules = mergeShadowRules(
					sessionRecord?.shadowRules,
					decision.shadowRules,
				);

				if (decision.decision === DecisionMachineDecision.Deny) {
					logger.info(() => ({
						msg: "Decision machine denied PoW captcha in server verification",
						data: {
							userAccount: challengeRecord.userAccount,
							reason: decision.reason,
							score: decision.score,
							tags: decision.tags,
						},
					}));

					// Decision machines are operator-authored JS — their `reason`
					// is just `string | undefined`. Cast to `ResultReason` at the
					// boundary so the strict types on `CaptchaResult` hold; the
					// canonical fallback is used when the DM returns no reason.
					const dmReason = (decision.reason ||
						ResultReason.CAPTCHA_DECISION_MACHINE_DENIED) as ResultReason;
					failResult = {
						status: CaptchaStatus.disapproved,
						reason: dmReason,
					};
					failReason = dmReason;
				} else {
					logger.debug(() => ({
						msg: "Decision machine allowed PoW captcha",
						data: {
							reason: decision.reason,
							score: decision.score,
							tags: decision.tags,
						},
					}));
				}
			} catch (error) {
				logger.error(() => ({
					msg: "Failed to run decision machine in server PoW verification",
					err: error,
				}));
				// Don't fail the captcha if decision machine fails - default to allow
			}
		}

		// Single batch write: combine all accumulated pow record updates + result
		const finalResult: CaptchaResult = failResult || {
			status: CaptchaStatus.approved,
		};
		if (failResult) {
			powRecordUpdates.result = failResult;
			// This write goes through `updatePowCaptchaRecord` (generic
			// partial), not `updatePowCaptchaRecordResult`, so the DB-layer
			// blocked-stamping doesn't fire — do it here at the call site.
			powRecordUpdates.blocked = isBlockingCaptchaResult(
				CaptchaType.pow,
				failResult,
			);
		}

		// Write pow record updates and session update in parallel
		const writePromises: Promise<void>[] = [];

		if (Object.keys(powRecordUpdates).length > 0) {
			writePromises.push(
				this.db.updatePowCaptchaRecord(
					challengeRecord.challenge,
					powRecordUpdates,
				),
			);
		}

		if (challengeRecord.sessionId) {
			writePromises.push(
				this.updateSessionRecordWithCache(
					challengeRecord.sessionId,
					{
						serverChecked: true,
						result: finalResult,
						...(isBlockingCaptchaResult(CaptchaType.pow, finalResult) && {
							blocked: true,
						}),
						...(matchedRule && { matchedRule }),
						...(shadowRules && { shadowRules }),
					},
					true,
				),
			);
		}

		// Backgrounded up to a cap; the claim above already made the token single-use.
		await verifyOutcomeWrites.add(Promise.all(writePromises), (err) => {
			logger.error(() => ({
				msg: "Failed to record the outcome of a PoW verification",
				err,
			}));
		});

		if (failReason) {
			return notVerified(failReason, challengeRecord.sessionId);
		}

		const hostname = solvedOnHostname(
			sessionRecord?.currentUrl,
			challengeRecord.headers,
		);
		return {
			verified: true,
			...(Number.isFinite(score) && { score }),
			...(challengeRecord.sessionId && {
				sessionId: challengeRecord.sessionId,
			}),
			...(hostname && { hostname }),
		};
	}
}
