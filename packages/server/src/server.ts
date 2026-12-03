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

import { HttpError, ProviderApi } from "@prosopo/api";
import { ProsopoError } from "@prosopo/common";
import { Keyring } from "@prosopo/keyring";
import { findProvider } from "@prosopo/load-balancer";
import { type LogLevel, type Logger, getLogger } from "@prosopo/logger";
import type { KeyringPair } from "@prosopo/types";
import {
	type CaptchaTimeoutOutput,
	CaptchaType,
	type ChallengeCaptchaType,
	ProcaptchaOutputSchema,
	type ProcaptchaToken,
	type ProsopoServerConfigOutput,
	type VerificationResponse,
	decodeProcaptchaOutput,
	isChallengeCaptchaType,
} from "@prosopo/types";
import { parseInteger, u8aToHex } from "@prosopo/util";
import { translate } from "./translate.js";

// Detect which section of the provider list the token's `providerUrl`
// was minted from.
//
// The provider list at https://provider-list.prosopo.io/ carries three
// concurrent views of the same provider set: the dual-stack entries at
// the top level (`https://pronode15.prosopo.io`), an `ipv4` sub-object
// (`https://ipv4.pronode15.prosopo.io`), and an `ipv6` sub-object.
// A session that pinned itself to a single-stack sub-zone advertises
// the sub-zone URL on the token, so an exact-string lookup against the
// dual-stack section returns nothing and the lambda logs
// `Provider not found` — leaving every affected session's
// `serverChecked` on mongo1 false.
//
// Deriving the ipMode from the token's own hostname and asking the
// load-balancer for the matching section keeps the equality check
// exact-string on both sides. Exported so tests can pin the exact
// contract.
export const detectIpMode = (
	providerUrl: string | undefined,
): "ipv4" | "ipv6" | undefined => {
	if (!providerUrl) return undefined;
	let hostname: string;
	try {
		hostname = new URL(providerUrl).hostname;
	} catch {
		return undefined;
	}
	if (hostname.startsWith("ipv4.")) return "ipv4";
	if (hostname.startsWith("ipv6.")) return "ipv6";
	return undefined;
};

// AbortSignal.timeout rejects fetch with a DOMException named TimeoutError.
const isTimeoutError = (err: unknown): boolean =>
	err instanceof Error && err.name === "TimeoutError";

export class ProsopoServer {
	// Tolerance for honest clock drift between the issuing provider and this
	// verifier when checking a token timestamp against "now".
	// Wider than the shared 5s CLOCK_SKEW_LEEWAY_SECONDS on purpose: it drops to that
	// value once a fleet clock-drift alert exists. That alert does not exist yet.
	static readonly CAPTCHA_TOKEN_FUTURE_SKEW_MS = 30_000;

	config: ProsopoServerConfigOutput;
	dappAccount: string | undefined;
	defaultEnvironment: string;
	logger: Logger;
	keyring: Keyring;
	pair: KeyringPair | undefined;

	constructor(config: ProsopoServerConfigOutput, pair?: KeyringPair) {
		this.config = config;
		this.pair = pair;
		this.defaultEnvironment = this.config.defaultEnvironment;
		this.dappAccount = this.config.account.address;
		this.logger = getLogger(
			this.config.logLevel as unknown as LogLevel,
			"@prosopo/server",
		);
		this.keyring = new Keyring({
			type: "sr25519",
		});
	}

	getProviderApi(providerUrl: string): ProviderApi {
		return new ProviderApi(
			providerUrl,
			this.dappAccount || "",
			this.config.providerRequestTimeoutMs,
		);
	}

	/**
	 * Verify a token with the issuing provider. Dispatches to the correct
	 * verify endpoint by inspecting the token's declared captchaType:
	 *  - puzzle        → submitPuzzleCaptchaVerify
	 *  - audio         → submitAudioCaptchaVerify
	 *  - iconOrder     → submitIconOrderCaptchaVerify
	 *  - pow           → submitPowCaptchaVerify
	 *  - image         → verifyDappUser
	 *  - authenticated → submitAuthenticatedCaptchaVerify (Web Bot Auth fast-path)
	 * When captchaType is absent (a legacy token minted before the field was
	 * added), fall back to the historical heuristic: presence of `challenge`
	 * routes to PoW, absence routes to image. Legacy puzzle tokens follow the
	 * PoW branch — same behaviour as before this dispatch was introduced.
	 * @param token
	 * @param timeouts
	 * @param providerUrl
	 * @param timestamp
	 * @param user
	 * @param challenge
	 * @param ip
	 * @param email
	 * @param captchaType
	 * @param clientSessionId - the session id the widget was rendered with
	 *   (`data-sessionid` / `renderOptions.sessionId`). When supplied, the
	 *   provider only verifies the token if the solve carries the same value.
	 */
	public async verifyProvider(
		token: string,
		timeouts: CaptchaTimeoutOutput,
		providerUrl: string,
		timestamp: number,
		user: string,
		challenge?: string,
		ip?: string,
		email?: string,
		captchaType?: CaptchaType,
		clientSessionId?: string,
	): Promise<VerificationResponse> {
		this.logger.info(() => ({
			data: { providerUrl, captchaType: captchaType ?? "legacy" },
			msg: "Verifying with provider",
		}));
		const dappUserSignature = this.pair?.sign(timestamp.toString());
		if (!dappUserSignature) {
			throw new ProsopoError({
				code: "INVALID_TIMESTAMP",
				errorSite: "SRVR-1",
				context: { error: "Timestamp not found" },
			});
		}
		const signatureHex = u8aToHex(dappUserSignature);
		const providerApi = this.getProviderApi(providerUrl);

		const verifiers: Record<
			ChallengeCaptchaType,
			{ label: string; verify: () => Promise<VerificationResponse> }
		> = {
			[CaptchaType.image]: {
				label: "Image",
				verify: () =>
					providerApi.verifyDappUser(
						token,
						signatureHex,
						user,
						timeouts.image.cachedTimeout,
						ip,
						email,
						clientSessionId,
					),
			},
			[CaptchaType.pow]: {
				label: "PoW",
				verify: () =>
					providerApi.submitPowCaptchaVerify(
						token,
						signatureHex,
						user,
						ip,
						email,
						clientSessionId,
					),
			},
			[CaptchaType.puzzle]: {
				label: "Puzzle",
				verify: () =>
					providerApi.submitPuzzleCaptchaVerify(
						token,
						signatureHex,
						user,
						ip,
						email,
						clientSessionId,
					),
			},
			[CaptchaType.iconOrder]: {
				label: "IconOrder",
				verify: () =>
					providerApi.submitIconOrderCaptchaVerify(
						token,
						signatureHex,
						user,
						ip,
						email,
						clientSessionId,
					),
			},
			[CaptchaType.audio]: {
				label: "Audio",
				verify: () =>
					providerApi.submitAudioCaptchaVerify(
						token,
						signatureHex,
						user,
						ip,
						email,
						clientSessionId,
					),
			},
		};

		if (isChallengeCaptchaType(captchaType)) {
			const { label, verify } = verifiers[captchaType];
			const timeout = this.config.timeouts[captchaType].cachedTimeout;
			if (!this.isRecent(timestamp, timeout, label)) {
				return this.notRecentResponse();
			}
			return await verify();
		}

		if (captchaType === CaptchaType.authenticated) {
			// Allow-rule fast-path — the token was minted for a request that
			// matched one of the site's Allow rules, so there is no captcha to
			// solve and no bot score to reason about. Freshness piggybacks on
			// the PoW timeout (same order of magnitude, no need for a separate
			// config value). `ip` is optional, as for the other types, and the
			// provider checks it against the site's IP validation rules.
			const authenticatedTimeout = this.config.timeouts.pow.cachedTimeout;
			if (!this.isRecent(timestamp, authenticatedTimeout, "Authenticated")) {
				return this.notRecentResponse();
			}
			return await providerApi.submitAuthenticatedCaptchaVerify(
				token,
				signatureHex,
				user,
				ip,
				email,
				clientSessionId,
			);
		}

		// Legacy path: no captchaType on the token. Preserve the historical
		// challenge/no-challenge heuristic so PoW and image tokens minted by
		// older client bundles still verify. Legacy puzzle tokens fall through
		// the PoW branch and 404 on the record lookup, which is the same
		// behaviour they had before this dispatch was introduced — the fix
		// requires the client bundle to be upgraded so the token itself
		// declares captchaType: puzzle.
		this.logger.warn(() => ({
			data: { challenge: Boolean(challenge) },
			msg: "Verifying legacy token without captchaType field; using challenge heuristic",
		}));
		if (challenge) {
			const powTimeout = this.config.timeouts.pow.cachedTimeout;
			if (!this.isRecent(timestamp, powTimeout, "PoW")) {
				return this.notRecentResponse();
			}
			return await providerApi.submitPowCaptchaVerify(
				token,
				signatureHex,
				user,
				ip,
				email,
				clientSessionId,
			);
		}
		const imageTimeout = this.config.timeouts.image.cachedTimeout;
		if (!this.isRecent(timestamp, imageTimeout, "Image")) {
			return this.notRecentResponse();
		}
		return await providerApi.verifyDappUser(
			token,
			signatureHex,
			user,
			timeouts.image.cachedTimeout,
			ip,
			email,
			clientSessionId,
		);
	}

	private isRecent(
		timestamp: number,
		timeoutMs: number,
		label: string,
	): boolean {
		if (!timestamp) return false;
		const age = Date.now() - timestamp;
		// A token stamped in the future is not fresh, it is forged or the clock
		// is skewed: `age < timeoutMs` alone treated any future timestamp as
		// recent, so a token dated hours ahead sailed through this local
		// pre-check. Allow a small skew for honest clock drift between the
		// issuing provider and this verifier, and reject anything beyond it.
		if (age < -ProsopoServer.CAPTCHA_TOKEN_FUTURE_SKEW_MS) {
			this.logger.error(() => ({
				data: { timestamp, timeoutMs },
				msg: `${label} captcha timestamp is in the future`,
			}));
			return false;
		}
		const recent = age < timeoutMs;
		if (!recent) {
			this.logger.error(() => ({
				data: { timestamp, timeoutMs },
				msg: `${label} captcha is not recent`,
			}));
		}
		return recent;
	}

	private notRecentResponse(): VerificationResponse {
		return {
			verified: false,
			status: translate("API.USER_NOT_VERIFIED_TIME_EXPIRED"),
		};
	}

	/**
	 * @param token
	 * @param ip
	 * @param email
	 * @param clientSessionId - see `verifyProvider`
	 */
	public async isVerified(
		token: ProcaptchaToken,
		ip?: string,
		email?: string,
		clientSessionId?: string,
	): Promise<VerificationResponse> {
		try {
			const payload = decodeProcaptchaOutput(token);

			const { providerUrl, challenge, timestamp, user, captchaType } =
				ProcaptchaOutputSchema.parse(payload);

			// Detect which section of the provider list this token was
			// minted against — dual-stack, `ipv4`, or `ipv6` — and load
			// only that section. The single-stack sections carry sub-zone
			// URLs (`https://ipv4.pronode15.prosopo.io`), so an exact-string
			// `find` against the dual-stack default would miss and the
			// lambda would emit `Provider not found`. See `detectIpMode`.
			const ipMode = detectIpMode(providerUrl);
			const provider = await findProvider(
				this.config.defaultEnvironment,
				providerUrl,
				ipMode,
				this.config.providerListTimeoutMs,
			);

			// if the provider is not found, return an error
			if (!provider) {
				this.logger.error(() => ({
					data: { providerUrl },
					msg: "Provider not found",
				}));
				return {
					verified: false,
					status: translate("API.USER_NOT_VERIFIED"),
				};
			}
			// Number() would sign "" as 0 and "abc" as NaN; a token whose
			// timestamp isn't an integer is malformed.
			const parsedTimestamp = parseInteger(timestamp, { min: 0 });
			if (!parsedTimestamp.ok) {
				throw new ProsopoError({
					code: "INVALID_TIMESTAMP",
					errorSite: "SRVR-2",
					cause: parsedTimestamp.error,
				});
			}
			const verificationResponse = await this.verifyProvider(
				token,
				this.config.timeouts,
				provider.url,
				parsedTimestamp.value,
				user,
				challenge,
				ip,
				email,
				captchaType,
				clientSessionId,
			);

			this.logger.info(() => ({
				data: {
					verificationResponse,
					providerUrl,
					user,
					challenge,
					captchaType: captchaType ?? "legacy",
					siteKey: this.pair?.address,
				},
			}));

			return verificationResponse;
		} catch (err) {
			// Any failure (malformed token, provider list or provider
			// unreachable, signer error) answers "not verified" rather than
			// throwing: callers that don't catch would otherwise turn a bad
			// token or a provider outage into a 500 from their own endpoint.
			// A timeout is flagged so a caller that fails open on an
			// unanswered verify can tell it apart from a rejection.
			const timedOut = isTimeoutError(err);
			const code = err instanceof HttpError ? err.status : timedOut ? 504 : 500;
			this.logger.error(() => ({ err, data: { token, code } }));
			return {
				verified: false,
				status: translate("API.USER_NOT_VERIFIED"),
				...(timedOut && { timedOut: true }),
			};
		}
	}
}
