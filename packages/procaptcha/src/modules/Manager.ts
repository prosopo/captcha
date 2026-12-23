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

import { stringToHex } from "@polkadot/util/string";
import { ProviderApi } from "@prosopo/api";
import { ProsopoError, toPublicError } from "@prosopo/common";
import {
	ExtensionLoader,
	buildClientMetaData,
	buildUpdateState,
	getDefaultEvents,
	getProcaptchaRandomActiveProvider,
	getSimdReadingsForSubmit,
	handOffEscalation,
	pickIpMode,
	pickRegion,
	providerRetry,
	sendChallengeMark,
	toCallbackError,
	widgetRequestHeaders,
} from "@prosopo/procaptcha-common";
import {
	type Account,
	ApiParams,
	type CaptchaResponseBody,
	type CaptchaSolution,
	CaptchaType,
	type FrictionlessState,
	InputMethod,
	type ProcaptchaCallbacks,
	type ProcaptchaClientConfigInput,
	type ProcaptchaClientConfigOutput,
	ProcaptchaConfigSchema,
	type ProcaptchaEscalationHandler,
	type ProcaptchaState,
	type ProcaptchaStateUpdateFn,
	type ReloadOptions,
	type TCaptchaSubmitResult,
	encodeProcaptchaOutput,
} from "@prosopo/types";
import { at, embedData, hashToHex } from "@prosopo/util";
import { sleep } from "@prosopo/util";
import { randomAsHex } from "@prosopo/util-crypto";
import ProsopoCaptchaApi from "./ProsopoCaptchaApi.js";

const defaultState = (): Partial<ProcaptchaState> => {
	return {
		// note order matters! see buildUpdateState. These fields are set in order, so disable modal first, then set loading to false, etc.
		showModal: false,
		loading: false,
		index: 0,
		challenge: undefined,
		solutions: undefined,
		isHuman: false,
		captchaApi: undefined,
		account: undefined,
		// don't handle timeout here, this should be handled by the state management
	};
};

/**
 * The state operator. This is used to mutate the state of Procaptcha during the captcha process. State updates are published via the onStateUpdate callback. This should be used by frontends, e.g. react, to maintain the state of Procaptcha across renders.
 */
export function Manager(
	configOptional: ProcaptchaClientConfigOutput,
	state: ProcaptchaState,
	onStateUpdate: ProcaptchaStateUpdateFn,
	callbacks: ProcaptchaCallbacks,
	frictionlessState?: FrictionlessState,
	// Reads the live honeypot input value at submit time. Returns undefined
	// when the honeypot is disabled or the input hasn't been filled.
	getHoneypotValue?: () => string | undefined,
	// Hands the reload button back to the caller. Supplied when something
	// above the manager owns re-minting the challenge — under frictionless the
	// sessionId this challenge was issued against has already been consumed
	// provider-side, so only the wrapper (which can run /frictionless again)
	// can produce a fresh one. When absent the manager reloads itself.
	onReloadRequest?: (
		x?: number,
		y?: number,
		options?: Pick<ReloadOptions, "switchToPuzzle">,
	) => void,
	onEscalate?: ProcaptchaEscalationHandler,
) {
	const events = getDefaultEvents(callbacks);

	// get the state update mechanism
	const updateState = buildUpdateState(state, onStateUpdate);

	let checkboxClickX = 0;
	let checkboxClickY = 0;
	let checkboxInputMethod = InputMethod.pointer;
	// URL of the provider used on the previous attempt. On a retry we exclude it
	// from the candidate pool so the fallback lands on a different provider.
	let previousProviderUrl: string | undefined;
	// The sessionId this manager has already exchanged for a challenge. The
	// provider consumes a session the moment it issues a challenge against it
	// (`checkAndRemoveSession`), so asking for a second challenge with the same
	// id is a guaranteed 400 NO_SESSION_FOUND. `defaultState()` doesn't
	// clear `sessionId` and `buildUpdateState` skips `undefined`, so a stale id
	// survives `resetState()` — any path that re-enters `start()` (a
	// providerRetry after a late failure, a `procaptcha:execute` event, a
	// non-delegated reload) would otherwise re-send it.
	let spentSessionId: string | undefined;

	/**
	 * Build the config on demand, using the optional config passed in from the outside. State may override various
	 * config values depending on the state of the captcha process. E.g. if the process has been started using account
	 * "ABC" and then the user changes account to "DEF" via the optional config prop, the account in use will not change.
	 * This is because the captcha process has already been started using account "ABC".
	 * @returns the config for procaptcha
	 */
	const getConfig = () => {
		const config: ProcaptchaClientConfigInput = {
			userAccountAddress: "",
			...configOptional,
		};
		// overwrite the account in use with the one in state if it exists. Reduces likelihood of bugs where the user
		// changes account in the middle of the captcha process.
		if (state.account) {
			config.userAccountAddress = state.account.account.address;
		}
		return ProcaptchaConfigSchema.parse(config);
	};

	/**
	 * Called on start of user verification. This is when the user ticks the box to claim they are human.
	 */
	const start = async (
		checkboxX = 0,
		checkboxY = 0,
		inputMethod: InputMethod = InputMethod.pointer,
	) => {
		checkboxClickX = checkboxX;
		checkboxClickY = checkboxY;
		if (state.answeredIncorrectly) {
			updateState({ answeredIncorrectly: false });
		}
		checkboxInputMethod = inputMethod;
		events.onOpen();
		await providerRetry(
			async () => {
				if (state.loading) {
					return;
				}
				if (state.isHuman) {
					return;
				}

				// set the loading flag to true (allow UI to show some sort of loading / pending indicator while we get the captcha process going)
				updateState({ loading: true });
				updateState({
					attemptCount: state.attemptCount ? state.attemptCount + 1 : 1,
				});
				updateState({
					sessionId: frictionlessState?.sessionId,
				});

				// snapshot the config into the state
				const config = getConfig();
				updateState({ dappAccount: config.account.address });

				// allow UI to catch up with the loading state
				await sleep(100);

				const account = await loadAccount();

				let captchaApi = state.captchaApi;

				if (!frictionlessState?.provider) {
					// Get a new random provider if
					// - we don't have a provider api instance (first time)
					// - we do have a provider api instance but no sessionId (image captcha only)
					const currentConfig = getConfig();
					const getRandomProviderResponse =
						await getProcaptchaRandomActiveProvider(
							currentConfig.defaultEnvironment,
							pickIpMode(currentConfig),
							{ attempt: state.attemptCount, excludeUrl: previousProviderUrl },
							pickRegion(currentConfig),
						);

					const providerUrl = getRandomProviderResponse.provider.url;
					previousProviderUrl = providerUrl;
					// get the provider api inst
					const { providerApi, siteKey } = await loadProviderApi(providerUrl);

					captchaApi = new ProsopoCaptchaApi(
						account.account.address,
						getRandomProviderResponse,
						providerApi,
						config.web2,
						siteKey,
					);
					updateState({ captchaApi });
				} else {
					const providerUrl = frictionlessState.provider.provider.url;
					const { providerApi, siteKey } = await loadProviderApi(providerUrl);
					captchaApi = new ProsopoCaptchaApi(
						account.account.address,
						frictionlessState.provider,
						providerApi,
						config.web2,
						siteKey,
					);
					updateState({ captchaApi });
				}

				// Short-circuit a challenge fetch we already know the provider
				// will reject, and route straight to the recovery path the
				// wrapper listens for — re-minting a session is the only way
				// forward, and the doomed round trip only delays it.
				if (state.sessionId && state.sessionId === spentSessionId) {
					const error = toPublicError(
						new ProsopoError({
							code: "NO_SESSION_FOUND",
							errorSite: "PCAP-18",
						}),
						"FRONTEND_ERROR",
					);
					updateState({ loading: false, error });
					events.onError(toCallbackError(undefined, error));
					return;
				}

				// Non-blocking check — attach SIMD readings only if the
				// prefetched benchmark has already resolved by this point.
				const simdReadingsOnChallenge = frictionlessState?.getSimdReadings
					? await frictionlessState.getSimdReadings(0)
					: undefined;
				// Mark the id spent as soon as the request goes out: once the
				// provider has seen it we must assume it is consumed, whether
				// the response is a challenge, a 4xx, or never arrives. A
				// transport failure is the only case where it may still be
				// live, and treating it as spent there costs one extra
				// /frictionless on the retry — cheaper than re-sending a dead
				// id and stranding the user on "No session found".
				const challengeSessionId = state.sessionId;
				if (challengeSessionId) spentSessionId = challengeSessionId;
				const challenge = await captchaApi?.getCaptchaChallenge(
					challengeSessionId,
					simdReadingsOnChallenge,
				);

				if (challenge.error) {
					updateState({
						loading: false,
						error: challenge.error,
					});
					events.onError(toCallbackError(undefined, challenge.error));
				} else {
					if (challenge.captchas.length <= 0) {
						throw new ProsopoError({
							code: "RECORD_NOT_FOUND",
							errorSite: "PCAP-1",
							message: "No captchas returned from provider",
						});
					}

					// setup timeout, taking the timeout from the individual captcha or the global default
					const timeMillis: number = challenge.captchas
						.map(
							(captcha) =>
								captcha.timeLimitMs || config.captchas.image.challengeTimeout,
						)
						.reduce((a: number, b: number) => a + b);
					const timeout = setTimeout(() => {
						if (disposed) return;
						events.onChallengeExpired();
						// expired, disallow user's claim to be human
						updateState({ isHuman: false, showModal: false, loading: false });
					}, timeMillis);

					sendChallengeMark(frictionlessState?.markChallenge, {
						e: "open",
						cid: challenge.requestHash,
						ck: "image",
					});
					// update state with new challenge
					updateState({
						index: 0,
						solutions: challenge.captchas.map(() => []),
						challenge,
						showModal: true,
						timeout,
						loading: false,
					});
				}
			},
			start,
			resetState,
			state.attemptCount,
			10,
		);
	};

	const submit = async () => {
		await providerRetry(
			async () => {
				// disable the time limit, user has submitted their solution in time
				clearTimeout();

				if (!state.challenge) {
					throw new ProsopoError({
						code: "RECORD_NOT_FOUND",
						errorSite: "PCAP-2",
						message: "No captcha found",
						context: { error: "Cannot submit, no Captcha found in state" },
					});
				}

				// hide the modal, no further input required from user
				updateState({ showModal: false });

				const challenge: CaptchaResponseBody = state.challenge;

				// append solution to each captcha in the challenge
				const captchaSolution: CaptchaSolution[] = state.challenge.captchas.map(
					(captcha, index) => {
						const solution = at(state.solutions, index);
						const shapeCoords = solution.flatMap(([_, x, y]) => [x, y]);
						const shapeInputMethods = solution.map(
							([, , , inputMethod]) => inputMethod,
						);
						const coords =
							index === 0
								? [checkboxClickX, checkboxClickY, ...shapeCoords]
								: shapeCoords;
						const inputMethods =
							index === 0
								? [checkboxInputMethod, ...shapeInputMethods]
								: shapeInputMethods;
						const countByte = 1;
						const salt = randomAsHex(
							coords
								.map((x) => x.toString(16).length + 4)
								.reduce((acc, curr) => acc + curr, countByte),
						);

						const saltCoord = embedData(salt, coords);
						return {
							captchaId: captcha.captchaId,
							captchaContentId: captcha.captchaContentId,
							salt: saltCoord,
							solution: solution.flatMap((s) => s[0]),
							inputMethods,
						};
					},
				);

				const account = getAccount();
				const signer = getExtension(account).signer;

				const first = at(challenge.captchas, 0);
				if (!first.datasetId) {
					throw new ProsopoError({
						code: "INVALID_DATA",
						errorSite: "PCAP-3",
						message: "Invalid captcha id",
						context: { error: "No datasetId set for challenge" },
					});
				}

				const captchaApi = state.captchaApi;

				if (!captchaApi) {
					throw new ProsopoError({
						code: "INVALID_REQUEST",
						errorSite: "PCAP-4",
						message: "Invalid token",
						context: { error: "No Captcha API found in state" },
					});
				}

				if (!signer || !signer.signRaw) {
					throw new ProsopoError({
						code: "CONFIG_INVALID",
						errorSite: "PCAP-5",
						message: "Can't find the keyringpair for {{address}}",
						context: {
							error:
								"Signer is not defined, cannot sign message to prove account ownership",
						},
					});
				}

				const userTimestampSignature = await signer.signRaw({
					address: account.account.address,
					data: stringToHex(challenge[ApiParams.timestamp]),
					type: "bytes",
				});

				sendChallengeMark(frictionlessState?.markChallenge, {
					e: "submit",
					cid: challenge.requestHash,
				});
				let encryptedBehavioralData: string | undefined;

				// Collect and encrypt behavioral data before submission
				if (
					frictionlessState?.encryptBehavioralData &&
					(frictionlessState?.behaviorCollector1 ||
						frictionlessState?.behaviorCollector2 ||
						frictionlessState?.behaviorCollector3 ||
						frictionlessState?.behaviorCollector4)
				) {
					try {
						const behavioralData = {
							collector1: frictionlessState.behaviorCollector1?.getData() || [],
							collector2: frictionlessState.behaviorCollector2?.getData() || [],
							collector3: frictionlessState.behaviorCollector3?.getData() || [],
							collector4: frictionlessState.behaviorCollector4?.getData() || [],
							deviceCapability: frictionlessState.deviceCapability || "unknown",
						};

						// Pack the behavioral data before stringifying
						const dataToEncrypt = frictionlessState.packBehavioralData
							? frictionlessState.packBehavioralData(behavioralData)
							: behavioralData;

						encryptedBehavioralData =
							await frictionlessState.encryptBehavioralData(
								JSON.stringify(dataToEncrypt),
							);
					} catch {
						// Silently ignore behavioral data errors - captcha should still work
					}
				}

				// Wait 5 secs for ongoing SIMD, else submit without
				const simdReadings = await getSimdReadingsForSubmit(frictionlessState);
				const clientMetaData = buildClientMetaData(
					getHoneypotValue?.(),
					getConfig().clientSessionId,
				);
				// send the commitment to the provider
				const submission: TCaptchaSubmitResult =
					await captchaApi.submitCaptchaSolution(
						userTimestampSignature.signature,
						challenge.requestHash,
						captchaSolution,
						challenge.timestamp,
						challenge.signature.provider.requestHash,
						encryptedBehavioralData,
						simdReadings,
						clientMetaData,
					);
				// A solve that lands after destroy must not reach the site.
				if (disposed) return;

				if (
					handOffEscalation(
						submission[0][ApiParams.escalation],
						onEscalate,
						checkboxClickX,
						checkboxClickY,
					)
				) {
					updateState({ loading: false });
					return;
				}

				// mark as is human if solution has been approved
				const isHuman = submission[0].verified;

				// update the state with the result of the submission
				updateState({
					submission,
					isHuman,
					loading: false,
				});
				if (state.isHuman) {
					const providerUrl = captchaApi.provider.provider.url;
					events.onHuman(
						encodeProcaptchaOutput({
							[ApiParams.providerUrl]: providerUrl,
							[ApiParams.user]: account.account.address,
							[ApiParams.dapp]: getDappAccount(),
							[ApiParams.commitmentId]: hashToHex(submission[1]),
							[ApiParams.timestamp]: challenge.timestamp,
							[ApiParams.signature]: {
								[ApiParams.provider]: {
									[ApiParams.requestHash]:
										challenge.signature.provider.requestHash,
								},
								[ApiParams.user]: {
									[ApiParams.timestamp]: userTimestampSignature.signature,
								},
							},
							[ApiParams.captchaType]: CaptchaType.image,
						}),
					);
					setValidChallengeTimeout();
				} else {
					events.onFailed();
					// Independent of onFailed, which sites routinely override: without
					// this the modal just closes and the user never learns why.
					updateState({ answeredIncorrectly: true });
					resetState(
						frictionlessState
							? () => frictionlessState.restart({ showRetry: true })
							: undefined,
					);
				}
			},
			start,
			resetState,
			state.attemptCount,
			10,
		);
	};

	const cancel = async () => {
		// disable the time limit
		clearTimeout();
		// abandon the captcha process and restart frictionless, if it exists
		resetState(frictionlessState?.restart);
		// trigger the onClose event
		events.onClose();
	};

	const reload = async (options?: Pick<ReloadOptions, "switchToPuzzle">) => {
		// disable the time limit
		clearTimeout();
		// trigger the onReload event
		events.onReload();
		if (onReloadRequest) {
			// Drop the spent challenge but leave the frictionless flow alone:
			// the caller re-runs it and re-mounts us against the new session.
			// Restarting frictionless from here instead would tear the widget
			// back down to an unticked checkbox, which is what made reload
			// look like it merely closed the modal.
			resetState();
			onReloadRequest(checkboxClickX, checkboxClickY, options);
			return;
		}
		// abandon the captcha process and restart frictionless, if it exists
		resetState(frictionlessState?.restart);
		if (!frictionlessState?.restart) {
			// start the captcha process again unless we need a new session,
			// keeping the checkbox click position so the replacement solution
			// still carries the real entry point rather than (0, 0)
			await start(checkboxClickX, checkboxClickY, checkboxInputMethod);
		}
	};

	/**
	 * (De)Select an image from the solution for the current round. If the hash is already in the solutions list, it will be removed (deselected) and if not it will be added (selected).
	 * @param hash the hash of the image
	 * @param x
	 * @param y
	 * @param inputMethod how the image was selected; pointer when not given
	 */
	const select = (
		hash: string,
		x?: number,
		y?: number,
		inputMethod: InputMethod = InputMethod.pointer,
	) => {
		if (!state.challenge) {
			throw new ProsopoError({
				code: "RECORD_NOT_FOUND",
				errorSite: "PCAP-6",
				message: "No captcha found",
				context: { error: "Cannot select, no Captcha found in state" },
			});
		}
		if (state.index >= state.challenge.captchas.length || state.index < 0) {
			throw new ProsopoError({
				code: "RECORD_NOT_FOUND",
				errorSite: "PCAP-7",
				message: "No captcha found",
				context: {
					error: "Cannot select, index is out of range for this Captcha",
				},
			});
		}
		const index = state.index;
		const solutions = state.solutions;
		const solution = at(solutions, index);
		if (solution.some((s) => s[0] === hash)) {
			// remove the hash from the solution
			const newSolution = solution.filter((s) => s[0] !== hash);
			solutions[index] = newSolution;
		} else {
			// add the hash to the solution
			solutions[index] = [...solution, [hash, x || 0, y || 0, inputMethod]];
		}
		updateState({ solutions });
	};

	/**
	 * Proceed to the next round of the challenge.
	 */
	const nextRound = () => {
		if (!state.challenge) {
			throw new ProsopoError({
				code: "RECORD_NOT_FOUND",
				errorSite: "PCAP-8",
				message: "No captcha found",
				context: { error: "Cannot select, no Captcha found in state" },
			});
		}
		if (state.index + 1 >= state.challenge.captchas.length) {
			throw new ProsopoError({
				code: "RECORD_NOT_FOUND",
				errorSite: "PCAP-9",
				message: "No captcha found",
				context: {
					error: "Cannot select, index is out of range for this Captcha",
				},
			});
		}

		updateState({ index: state.index + 1 });
	};

	// Returns the site key alongside the client so callers don't have to
	// re-narrow `config.account.address` (optional on the config type) after
	// this function has already proven it is set.
	const loadProviderApi = async (providerUrl: string) => {
		const config = getConfig();
		const siteKey = config.account.address;
		if (!siteKey) {
			throw new ProsopoError({
				code: "SITE_KEY_MISSING",
				errorSite: "PCAP-10",
			});
		}
		return {
			providerApi: new ProviderApi(
				providerUrl,
				siteKey,
				undefined,
				widgetRequestHeaders(config.language, config.integration),
			),
			siteKey,
		};
	};

	const clearTimeout = () => {
		// clear the timeout
		window.clearTimeout(Number(state.timeout));
		// then clear the timeout from the state
		updateState({ timeout: undefined });
	};

	const setValidChallengeTimeout = () => {
		const timeMillis: number = configOptional.captchas.image.solutionTimeout;
		const successfullChallengeTimeout = setTimeout(() => {
			if (disposed) return;
			// Human state expired, disallow user's claim to be human
			updateState({ isHuman: false });

			events.onExpired();
		}, timeMillis);

		updateState({ successfullChallengeTimeout });
	};

	const resetState = (frictionlessRestart?: () => void) => {
		// clear timeout just in case a timer is still active (shouldn't be)
		clearTimeout();
		// an earlier solve's expiry must not fire against the fresh session
		window.clearTimeout(Number(state.successfullChallengeTimeout));
		updateState(defaultState());
		events.onReset();
		// reset the frictionless state if it exists
		if (frictionlessRestart) {
			frictionlessRestart();
		}
	};

	/**
	 * Load the account using address specified in config, or generate new address if not found in local storage for web2 mode.
	 */
	const loadAccount = async () => {
		const config = getConfig();
		// check if account has been provided in config (doesn't matter in web2 mode)
		if (!config.web2 && !config.userAccountAddress) {
			throw new ProsopoError({
				code: "ACCOUNT_NOT_FOUND",
				errorSite: "PCAP-11",
				context: { error: "Account address has not been set for web3 mode" },
			});
		}

		// check if account exists in extension
		const selectAccount = async () => {
			const ext = new (await ExtensionLoader(config.web2))();

			if (frictionlessState) {
				return frictionlessState.userAccount;
			}

			return await ext.getAccount(config);
		};

		const account = await selectAccount();

		updateState({ account });

		return getAccount();
	};

	const getAccount = () => {
		if (!state.account) {
			throw new ProsopoError({
				code: "ACCOUNT_NOT_FOUND",
				errorSite: "PCAP-12",
				context: { error: "Account not loaded" },
			});
		}
		const account: Account = state.account;
		return account;
	};

	const getDappAccount = () => {
		if (!state.dappAccount) {
			throw new ProsopoError({
				code: "SITE_KEY_MISSING",
				errorSite: "PCAP-13",
			});
		}

		const dappAccount: string = state.dappAccount;
		return dappAccount;
	};

	const getExtension = (account: Account) => {
		if (!account.extension) {
			throw new ProsopoError({
				code: "WALLET_NOT_FOUND",
				errorSite: "PCAP-14",
				message: "Polkadot extension not found",
				context: { error: "Extension not loaded" },
			});
		}

		return account.extension;
	};

	// Set once the widget that owns this manager is torn down. A solve still in
	// flight can land afterwards, so the timer callbacks check it as well as
	// being cleared here.
	let disposed = false;

	/**
	 * Stops this manager's challenge and solution-expiry timers without firing
	 * any event. Left running after the widget is destroyed (reset(), a
	 * restart, an SPA route change) they fired onExpired/onReset later on,
	 * which also cleared the replacement widget's token from the form.
	 */
	const dispose = () => {
		disposed = true;
		window.clearTimeout(Number(state.timeout));
		window.clearTimeout(Number(state.successfullChallengeTimeout));
	};

	return {
		start,
		cancel,
		submit,
		select,
		nextRound,
		reload,
		dispose,
	};
}
