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

import { ProsopoError, toPublicError } from "@prosopo/common";
import { loadI18next, localiseError, toCallbackError } from "@prosopo/locale";
import {
	type Activation,
	type CheckboxProps,
	type Component,
	type StaticComponent,
	Teardown,
	type WidgetHandle,
	type WidgetMountFn,
	clearElement,
	createElement,
	getDefaultEvents,
	getRestartDelayMs,
	isEventTrusted,
	isSecureBrowserContext,
	mountTestModeBanner,
	mountWidgetCheckbox,
	providerRetry,
	widgetLinkContext,
} from "@prosopo/procaptcha-common";
import {
	type BotDetectionFunctionResult,
	CaptchaType,
	type FrictionlessState,
	ModeEnum,
	type ModeType,
	PROCAPTCHA_START_EVENT,
	ProcaptchaConfigSchema,
	type ProcaptchaEscalationHandler,
	type ProcaptchaFrictionlessProps,
	type ProcaptchaProps,
	type ProcaptchaStartEventDetail,
	type RefreshSwitchTarget,
	type ReloadOptions,
	StartModeEnum,
	type WidgetError,
} from "@prosopo/types";
import { createTheme } from "@prosopo/widget-skeleton";
import { mountAuthenticatedBadge } from "./authenticatedBadge.js";
import customDetectBot from "./customDetectBot.js";
import { evaluateFrictionlessResult } from "./frictionlessResultGuard.js";
import {
	type MutableRef,
	type RetryCoords,
	consumeRetryMountProps,
	handleSessionInvalidated,
	normaliseRetryCoords,
} from "./sessionInvalidatedRecovery.js";
import { claimWidgetSlot, releaseWidgetSlot } from "./widgetSlot.js";

const frontendError = (error: ProsopoError): WidgetError =>
	toPublicError(error, "FRONTEND_ERROR");

const MAX_PRESS_HOLD_MS = 1000;

const PROCAPTCHA_EXECUTE_EVENT = "procaptcha:execute";

// Each session uses exactly one solver — chosen by the /frictionless response.
const ProcaptchaLoader = async () =>
	(await import("@prosopo/procaptcha-react")).mountProcaptchaImageWidget;
const ProcaptchaPuzzleLoader = async () =>
	(await import("@prosopo/procaptcha-puzzle")).mountProcaptchaPuzzleWidget;
const ProcaptchaIconOrderLoader = async () =>
	(await import("@prosopo/procaptcha-icon-order"))
		.mountProcaptchaIconOrderWidget;
const ProcaptchaPowLoader = async () =>
	(await import("@prosopo/procaptcha-pow")).mountProcaptchaPowWidget;
const ProcaptchaAudioLoader = async () =>
	(await import("@prosopo/procaptcha-audio")).mountProcaptchaAudioWidget;

/** Solvers that ask for a fresh session through `onReload`. */
const reloadableSolverLoaders: ReadonlyMap<
	string,
	() => Promise<WidgetMountFn>
> = new Map<string, () => Promise<WidgetMountFn>>([
	[CaptchaType.image, ProcaptchaLoader],
	[CaptchaType.puzzle, ProcaptchaPuzzleLoader],
	[CaptchaType.iconOrder, ProcaptchaIconOrderLoader],
]);

const refreshSwitchTarget = (
	options: ReloadOptions | undefined,
): RefreshSwitchTarget | undefined => {
	if (true !== options?.refresh) return undefined;
	if (true === options.switchToImage) return CaptchaType.image;
	if (true === options.switchToPuzzle) return CaptchaType.puzzle;
	return undefined;
};

/** Mirrors the provider's `isAudioAlternativeSessionType`. */
const offersAudioAlternative = (captchaType: string): boolean =>
	reloadableSolverLoaders.has(captchaType);

export interface ProcaptchaFrictionlessHandle {
	destroy(): void;
}

type FrictionlessLoadingState = {
	loading: boolean;
	attemptCount: number;
	errorMessage?: string;
};

const defaultLoadingState = (
	attemptCount: number,
): FrictionlessLoadingState => ({
	loading: false,
	attemptCount,
});

export const mountProcaptchaFrictionless = (
	container: HTMLElement,
	props: ProcaptchaFrictionlessProps,
): ProcaptchaFrictionlessHandle => {
	const {
		config,
		callbacks,
		restart,
		i18n,
		detectBot = customDetectBot,
		container: widgetContainer,
	} = props;

	const teardown = new Teardown();
	const events = getDefaultEvents(callbacks);

	let state = defaultLoadingState(0);
	let destroyed = false;

	// Coords carried over from an `onSessionInvalidated` event on the inner
	// widget. Consumed once by the next `renderForCaptchaType` — the resumed
	// widget mounts with `autoStart` + `startCoords` so the user doesn't have
	// to click the checkbox a second time and the checkbox click position is
	// preserved in the eventual solution salt.
	const pendingRetryCoords: MutableRef<RetryCoords | null> = { current: null };
	// Bounded outer guard so a persistently broken session doesn't loop. Each
	// re-mint costs a /frictionless round trip, so the count is capped — but
	// it is a count rather than a one-shot, because a widget legitimately
	// mints a new session every time the user presses reload. `onReload`
	// clears it for the same reason. When the budget is spent we fall over
	// visibly (see `onSessionInvalidated`) instead of leaving the user on a
	// dead "No session found" checkbox.
	const sessionInvalidatedAttempts: MutableRef<number> = { current: 0 };
	// Escalation sessions we have already mounted a widget for. The provider
	// mints exactly one escalation session per PoW solution and consumes it on
	// the first challenge fetch, so a repeat handoff for the same id can only
	// produce a widget that 400s with NO_SESSION_FOUND. The PoW manager fires
	// `onEscalate` from inside its `providerRetry`-wrapped `submit()`, so a
	// throw anywhere after the handoff re-runs submit and escalates a second
	// time on the same envelope.
	const escalatedSessionIds = new Set<string>();
	// Set when the next mount must open its challenge without waiting for a
	// checkbox click. Held here rather than passed through `start()` because
	// `providerRetry` re-invokes `start` with no arguments, which would
	// otherwise drop the flag on the first provider retry.
	let nextMountAutoStart = false;
	// Set when the re-mint was triggered by a wrong puzzle answer rather than a
	// reload press, so the replacement challenge still tells the user they
	// missed. Held alongside `nextMountAutoStart` for the same reason.
	// Also seeded by a full restart after a rejected image answer.
	let nextMountShowRetry = true === props.startShowRetry;
	// The session the user refreshed away from, sent with the next
	// /frictionless request so the provider can count refreshes in a row.
	// Survives provider retries for the same reason as `nextMountAutoStart`,
	// and is cleared once a replacement session has been minted.
	let nextRefreshOf: string | undefined;
	// The challenge type the user asked that replacement to switch to.
	let nextSwitchTo: RefreshSwitchTarget | undefined;
	// The puzzle challenge the user answered wrongly, sent with the next
	// /frictionless request so the provider can judge the replacement on that
	// solve's device. Kept and cleared alongside `nextRefreshOf`.
	let nextRetryOf: string | undefined;
	// Challenges in a row replaced by a wrong answer or a refresh. Lets the
	// puzzle draw its switch to an image challenge more prominently for a user
	// who looks to be struggling.
	let replacementCount = 0;
	// Set when the user asks for audio, and kept across re-mints until one comes
	// back with no visual challenge to swap for it. /frictionless knows nothing
	// of the choice and keeps handing back the site's visual type.
	let audioChosen = false;
	let audioAlternativeAvailable = false;
	const manualStart = StartModeEnum.manual === config.startMode;
	let manualStarted = false;
	// The inner widget only listens for `procaptcha:execute` once /frictionless
	// has answered, its chunk has loaded and it has mounted. An execute() in
	// that window (e.g. a fast form submit) would otherwise be dropped and the
	// challenge never open, so it is held here and replayed on mount.
	let pendingExecute = true === props.startPendingExecute;
	const siteKey = config.account?.address ?? "";
	const banner: StaticComponent = mountTestModeBanner(container, { siteKey });
	const widgetSlot = claimWidgetSlot(siteKey);
	teardown.add(() => releaseWidgetSlot(siteKey, widgetSlot));

	// The solver (or the placeholder checkbox) renders here. Swapping the slot's
	// contents replaces what the React version did by putting an element in
	// state and letting the reconciler diff it.
	const slot = createElement("div");
	container.appendChild(slot);

	let solver: WidgetHandle | undefined;
	let placeholder: Component<CheckboxProps> | undefined;

	// A press that starts on the placeholder has to end on it: swap the solver
	// in mid-press and the browser fires the click on neither box, so it is
	// lost. The swap waits for the press to finish, which lets the click be
	// held and replayed instead. Capped, since a release outside the page may
	// never be reported.
	let pressReleased: Promise<void> | undefined;
	teardown.addEventListener(slot, "pointerdown", (event: Event) => {
		if (!placeholder || !isEventTrusted(event)) return;
		pressReleased = new Promise<void>((resolve: () => void) => {
			const release = () => {
				clearTimeout(timer);
				window.removeEventListener("pointerup", release, true);
				window.removeEventListener("pointercancel", release, true);
				setTimeout(resolve, 0);
			};
			const timer = setTimeout(release, MAX_PRESS_HOLD_MS);
			window.addEventListener("pointerup", release, true);
			window.addEventListener("pointercancel", release, true);
		});
	});

	const clearSlot = () => {
		solver?.destroy();
		solver = undefined;
		placeholder?.destroy();
		placeholder = undefined;
		clearElement(slot);
	};

	const renderPlaceholder = (
		mode: ModeType,
		errorMessage: string | undefined,
		loading: boolean,
		onChange?: CheckboxProps["onChange"],
	) => {
		const props: CheckboxProps = {
			nonce: config.nonce,
			theme: createTheme(config.theme, config),
			onChange: onChange ?? (() => undefined),
			checked: false,
			labelText: i18n.isInitialized ? i18n.t("WIDGET.I_AM_HUMAN") : "",
			error: errorMessage,
			loadingText: i18n.isInitialized ? i18n.t("WIDGET.CHECKING") : undefined,
			loading,
			link: widgetLinkContext(siteKey, config.language),
		};

		// A checkbox drawn in a frame reloads the frame when it is remounted,
		// so one already in the slot is updated instead.
		if (placeholder && !solver && "invisible" !== mode) {
			placeholder.update(props);
			return;
		}

		clearSlot();

		if ("invisible" === mode) {
			return;
		}

		placeholder = mountWidgetCheckbox(slot, props);
	};

	// `??`, not `||`: every caller that wants the counter back at zero passes
	// literal 0, and `0 || current` silently kept the old count. `start()` then
	// tripped its own `attemptCount >= 5` fall-over after five *cumulative*
	// runs in a widget lifetime — five reload presses were enough to strand the
	// user on the error placeholder even though every one of them succeeded.
	// Every detection loads a fresh detector with its own page listeners. The
	// previous one's are stopped once its session is replaced, so a page that
	// keeps resetting the widget does not pile them up.
	let liveTrackerStops: (() => void)[] = [];
	const adoptTrackers = (result: BotDetectionFunctionResult): void => {
		const stops = [
			result.behaviorCollector1,
			result.behaviorCollector2,
			result.behaviorCollector3,
			result.behaviorCollector4,
		].flatMap((collector) => (collector ? [collector.stop] : []));
		for (const stop of liveTrackerStops) {
			if (!stops.includes(stop)) stop();
		}
		liveTrackerStops = stops;
	};

	const resetState = (attemptCount?: number) => {
		state = defaultLoadingState(attemptCount ?? state.attemptCount);
	};

	// How many silent restarts this widget has already run. Drives the backoff
	// so a client whose session keeps going missing costs the fleet a request
	// every two minutes rather than every ten seconds, forever.
	let restartCount = 0;

	const restartComponentTimeout = () => {
		if (destroyed) return;
		const delay = getRestartDelayMs(restartCount);
		restartCount += 1;
		const timer = setTimeout(() => {
			resetState(0);
			events.onReset();
			restart();
		}, delay);
		teardown.add(() => clearTimeout(timer));
	};

	const cannotLoadText = (): string =>
		i18n.isInitialized ? i18n.t("WIDGET.CANNOT_LOAD") : "Cannot load CAPTCHA";

	const fallOverWithStyle = (error?: WidgetError) => {
		// We could always re-render here after a period but this will result in
		// never-ending requests to Providers when settings are incorrect, or the
		// user is not human. We need to selectively re-render for events like
		// `no session found` but not for other errors.
		//
		// NO_SESSION_FOUND is ours to fix and not the user's to read: the
		// session behind the challenge is gone, the only way forward is a new
		// one, and we are already minting it. Leave the checkbox in its loading
		// state and re-mint behind it, rather than parking a support code on a
		// widget that is about to start working again.
		if (error?.code === "NO_SESSION_FOUND") {
			restartComponentTimeout();
			renderPlaceholder(config.mode, undefined, true);
			return;
		}
		renderPlaceholder(
			config.mode,
			error ? localiseError(i18n, error) : cannotLoadText(),
			false,
		);
	};

	// The inner widget is now listening, so an execute() that arrived while
	// /frictionless was still in flight can be delivered. It goes to the
	// container, not document, so other widgets on the page don't run twice.
	const replayPendingExecute = () => {
		if (!pendingExecute) {
			return;
		}
		pendingExecute = false;
		(widgetContainer ?? document).dispatchEvent(
			new CustomEvent(PROCAPTCHA_EXECUTE_EVENT),
		);
	};

	// Mount the captcha widget that matches the chosen type. Used both for the
	// initial frictionless decision and for the post-pow escalation handoff —
	// in the latter case the FrictionlessState carries the new sessionId minted
	// by the provider when it decided PoW alone wasn't enough.
	const renderForCaptchaType = async (
		captchaType: string,
		frictionlessState: FrictionlessState,
		autoStart = false,
		escalationCoords?: RetryCoords,
	): Promise<void> => {
		if (destroyed) return;
		// Audio is mounted against the visual session /frictionless just minted.
		audioChosen = audioChosen && offersAudioAlternative(captchaType);

		const onEscalate: ProcaptchaEscalationHandler = (
			next: Parameters<ProcaptchaEscalationHandler>[0],
			newSessionId: string,
			coords?: RetryCoords,
		) => {
			// Idempotent per escalation session — see `escalatedSessionIds`.
			// Without this a re-run of the PoW widget's `submit()` mounts a
			// second widget against the session the first one already spent,
			// which the provider answers with 400 NO_SESSION_FOUND.
			if (escalatedSessionIds.has(newSessionId)) return;
			escalatedSessionIds.add(newSessionId);
			void renderForCaptchaType(
				next,
				{
					...frictionlessState,
					sessionId: newSessionId,
				},
				true,
				coords,
			);
		};

		// The provider returned NO_SESSION_FOUND on the inner widget's
		// challenge fetch — the sessionId minted upstream is no longer usable
		// (a duplicate /captcha/{type} POST consumed it first, or the widget
		// re-sent an id it had already spent). Re-run the frictionless flow to
		// mint a fresh session, then re-mount the inner widget with the
		// preserved checkbox click coords so the user is not asked to click a
		// second time.
		//
		// The inner widget cannot recover on its own here: it always takes
		// this branch and returns before its own `frictionlessState.restart()`
		// fallback, and it is rebuilt from scratch on every re-mount. So
		// whatever this handler declines to do, nothing else does — hence the
		// terminal `fallOverWithStyle` rather than a silent return once the
		// retry budget is spent.
		const onSessionInvalidated = (x?: number, y?: number) => {
			const { shouldRestart } = handleSessionInvalidated(
				x,
				y,
				sessionInvalidatedAttempts,
				pendingRetryCoords,
			);
			if (shouldRestart) {
				resetState(0);
				void start();
				return;
			}
			// Budget spent. Surface the error on the checkbox and let
			// `fallOverWithStyle`'s NO_SESSION_FOUND branch schedule the
			// 10-second full restart, so the user always has a way back.
			const error = frontendError(
				new ProsopoError({ code: "NO_SESSION_FOUND", errorSite: "FRIC-3" }),
			);
			events.onError(toCallbackError(i18n, error));
			fallOverWithStyle(error);
		};

		// The widget wants a replacement challenge — the user pressed reload, or
		// the puzzle rejected their answer. The provider consumed this session
		// when it issued the challenge, so there is no way to ask it for another
		// one — mint a new session by re-running frictionless and re-mount the
		// widget with `autoStart`, which is what makes a new challenge appear
		// instead of the modal simply closing. Not one-shot: the user may keep
		// asking for a different challenge, and at a low `puzzleTolerance` they
		// may well miss several in a row.
		const onReload = (x?: number, y?: number, options?: ReloadOptions) => {
			pendingRetryCoords.current = normaliseRetryCoords(x, y);
			nextMountAutoStart = true;
			nextMountShowRetry = true === options?.showRetry;
			nextRefreshOf =
				true === options?.refresh ? frictionlessState.sessionId : undefined;
			nextRetryOf = true === options?.refresh ? undefined : options?.retryOf;
			nextSwitchTo = refreshSwitchTarget(options);
			replacementCount = nextSwitchTo ? 0 : replacementCount + 1;
			// A reload mints a genuinely new session, so the invalidation
			// budget for the *previous* one shouldn't count against it.
			sessionInvalidatedAttempts.current = 0;
			resetState(0);
			void start();
		};

		// The visual challenge spent this session, so audio needs a fresh one.
		const onRequestAudioAlternative = () => {
			audioChosen = true;
			nextMountAutoStart = true;
			sessionInvalidatedAttempts.current = 0;
			resetState(0);
			void start();
		};

		// Consume any pending retry coords at mount time — the resumed widget
		// owns them for exactly one auto-fired `manager.start(x, y)`. Cleared so
		// a subsequent escalation/re-render doesn't accidentally re-inject.
		// Escalation coords (from a PoW→image/puzzle handoff) take precedence
		// over pending retry coords when both are present, because escalation
		// is the current transition and the pending retry belongs to a prior
		// widget instance that never got to consume them. Read only once the
		// solver's chunk has loaded, because the placeholder stays clickable
		// while it loads.
		const takeWidgetProps = (): ProcaptchaProps => {
			const forcedAutoStart = nextMountAutoStart;
			nextMountAutoStart = false;
			const startShowRetry = nextMountShowRetry;
			nextMountShowRetry = false;
			const { autoStart: resumedAutoStart, startCoords: retryStartCoords } =
				consumeRetryMountProps(
					pendingRetryCoords,
					autoStart || forcedAutoStart,
				);
			return {
				config,
				callbacks,
				frictionlessState,
				i18n,
				autoStart: resumedAutoStart,
				startCoords: escalationCoords ?? retryStartCoords,
				startShowRetry,
				startReplacementCount: replacementCount,
				onSessionInvalidated,
				container: widgetContainer,
			};
		};

		if (CaptchaType.authenticated === captchaType) {
			// Web Bot Auth pre-verified pass-through. No challenge, no
			// interaction — the badge fires the token on mount, or on execute()
			// when invisible. Skip the loader chain the other branches use
			// because there is no captcha module to lazy-import here.
			if (!frictionlessState.sessionId) {
				events.onError(
					toCallbackError(
						i18n,
						frontendError(
							new ProsopoError({
								code: "UNEXPECTED",
								errorSite: "FRIC-5",
								message:
									"authenticated captcha response missing sessionId — provider is misbehaving",
								public: true,
							}),
						),
					),
				);
				fallOverWithStyle();
				return;
			}
			clearSlot();
			solver = mountAuthenticatedBadge(slot, {
				sessionId: frictionlessState.sessionId,
				agent: frictionlessState.agent,
				dapp: config.account.address ?? "",
				userAccount: frictionlessState.userAccount,
				provider: frictionlessState.provider,
				callbacks,
				theme: createTheme(config.theme, config),
				labels: i18n.isInitialized
					? {
							verifiedAgent: i18n.t("WIDGET.VERIFIED_AGENT"),
							trustedRequest: i18n.t("WIDGET.TRUSTED_REQUEST"),
						}
					: undefined,
				invisible: ModeEnum.invisible === config.mode,
				widgetContainer,
				expiresInMs:
					ProcaptchaConfigSchema.parse(config).captchas.pow.solutionTimeout,
				restart,
			});
			replayPendingExecute();
			return;
		}

		const loadReloadableSolver = audioChosen
			? ProcaptchaAudioLoader
			: reloadableSolverLoaders.get(captchaType);
		if (loadReloadableSolver) {
			const offerAudio = audioAlternativeAvailable && !audioChosen;
			const mount = await loadReloadableSolver();
			await pressReleased;
			if (destroyed) return;
			clearSlot();
			solver = mount(slot, {
				...takeWidgetProps(),
				onReload,
				onEscalate,
				...(offerAudio && {
					audioAlternativeAvailable: true,
					onRequestAudioAlternative,
				}),
			});
			replayPendingExecute();
			return;
		}

		const mount = await ProcaptchaPowLoader();
		await pressReleased;
		if (destroyed) return;
		clearSlot();
		solver = mount(slot, { ...takeWidgetProps(), onEscalate });
		replayPendingExecute();
	};

	const start = async (): Promise<void> => {
		if (destroyed) return;
		// Procaptcha cannot run over plain HTTP (no SubtleCrypto etc.), which
		// would otherwise fail later with a cryptic provider-selection error.
		// Surface a clear, non-retrying message instead.
		if (!isSecureBrowserContext()) {
			const error = frontendError(
				new ProsopoError({ code: "INSECURE_CONTEXT", errorSite: "FRIC-4" }),
			);
			events.onError(toCallbackError(i18n, error));
			fallOverWithStyle(error);
			return;
		}

		await providerRetry(
			async () => {
				state.attemptCount += 1;

				const configOutput = ProcaptchaConfigSchema.parse(config);
				// After the first attempt, tell detection this is a retry so it
				// re-selects a random provider from the list rather than re-using
				// the DNS-routed pronode that just failed.
				const result = await detectBot(
					configOutput,
					widgetContainer,
					restart,
					{ attempt: state.attemptCount },
					nextRefreshOf,
					nextSwitchTo,
					widgetSlot,
					nextRetryOf,
				);
				if (destroyed) return;

				const guard = evaluateFrictionlessResult(result);
				if ("error" === guard.kind) {
					// Throwing hands this to providerRetry, which re-rolls onto a
					// different provider. The client does not throw on a 400 with a
					// JSON body, so without this an unrecognised provider-side
					// failure stranded the user on the first response even when
					// every other node was healthy.
					if (guard.retryable) {
						throw new Error(guard.message);
					}
					state = {
						...state,
						loading: false,
						errorMessage: guard.message,
					};
					events.onError(
						toCallbackError(
							i18n,
							guard.error ??
								frontendError(
									new ProsopoError({
										code: "UNEXPECTED",
										errorSite: "FRIC-6",
										message: guard.message,
										public: true,
									}),
								),
						),
					);
					fallOverWithStyle(guard.error);
					return;
				}

				nextRefreshOf = undefined;
				nextSwitchTo = undefined;
				nextRetryOf = undefined;
				adoptTrackers(result);

				const frictionlessState: FrictionlessState = {
					provider: result.provider,
					sessionId: result.sessionId,
					userAccount: result.userAccount,
					restart, // Pass restart function
					behaviorCollector1: result.behaviorCollector1,
					behaviorCollector2: result.behaviorCollector2,
					behaviorCollector3: result.behaviorCollector3,
					behaviorCollector4: result.behaviorCollector4,
					deviceCapability: result.deviceCapability,
					encryptBehavioralData: result.encryptBehavioralData,
					getSimdReadings: result.getSimdReadings,
					markChallenge: result.markChallenge,
					hp: result.hp,
					puzzleKey: result.puzzleKey,
					agent: result.agent,
				};

				audioAlternativeAvailable = true === result.audioAlternativeAvailable;

				await renderForCaptchaType(result.captchaType, frictionlessState);

				state = {
					...state,
					loading: false,
				};
			},
			start,
			resetState,
			state.attemptCount,
			5,
		).finally(() => {
			if (destroyed) return;
			if (state.attemptCount >= 5) {
				// Retries swallow the underlying error, so without this a site's
				// error callback never fires for a failure that retried — it would
				// have fired immediately before retrying was introduced.
				events.onError(
					toCallbackError(
						i18n,
						frontendError(
							new ProsopoError({
								code: "UNEXPECTED",
								errorSite: "FRIC-7",
								message: "Cannot load CAPTCHA",
								public: true,
							}),
						),
					),
				);
				fallOverWithStyle();
				restartComponentTimeout();
			}
		});
	};

	/**
	 * `startMode: "manual"` defers the whole frictionless flow until the site
	 * (or the user, via the placeholder checkbox) asks for it. One-shot: the
	 * flow runs at most once per widget lifetime, however many triggers fire.
	 */
	const startManually = async (
		autoStart: boolean,
		coords?: RetryCoords,
	): Promise<void> => {
		if (manualStarted) return;
		manualStarted = true;
		pendingRetryCoords.current = coords ?? null;
		nextMountAutoStart = autoStart;
		renderPlaceholder(config.mode, state.errorMessage, true);
		await start();
	};

	if (config.language) {
		if (i18n) {
			if (i18n.language !== config.language) {
				void i18n.changeLanguage(config.language);
			}
		} else {
			// Direct consumers don't go through WidgetFactory, so pass the language
			// into loadI18next — first init boots with the right language (skipping
			// browser detection), and subsequent calls reconcile via changeLanguage
			// inside loadI18next.
			void loadI18next(false, config.language);
		}
	}

	const clickCoords = (activation: Activation): RetryCoords | null =>
		normaliseRetryCoords(activation.x, activation.y);

	const manualCheckboxHandler: CheckboxProps["onChange"] = async (
		activation: Activation,
	): Promise<void> => {
		await startManually(true, clickCoords(activation) ?? undefined);
	};

	// Detection takes seconds, and the user should not have to wait it out
	// before the checkbox responds. A click while it runs is held and replayed
	// on the solver detection picks, so no token is issued any sooner.
	const holdClickUntilDetected: CheckboxProps["onChange"] = (
		activation: Activation,
	): void => {
		pendingRetryCoords.current = clickCoords(activation);
		nextMountAutoStart = true;
		renderPlaceholder(config.mode, undefined, true);
	};

	renderPlaceholder(
		config.mode,
		state.errorMessage,
		false,
		manualStart ? manualCheckboxHandler : holdClickUntilDetected,
	);

	if (manualStart) {
		teardown.addEventListener(document, PROCAPTCHA_START_EVENT, (event) => {
			const detail = (event as CustomEvent<ProcaptchaStartEventDetail>).detail;
			if (
				detail?.element &&
				widgetContainer &&
				!detail.element.contains(widgetContainer)
			) {
				return;
			}
			void startManually(false);
		});
		teardown.addEventListener(document, PROCAPTCHA_EXECUTE_EVENT, () => {
			void startManually(true);
		});
	} else {
		// Mirrors the inner widgets' own listeners: a targeted execute() arrives
		// on the container in either mode, a bare one on document in invisible
		// mode. Either is held until a widget exists to receive it.
		const holdExecute = () => {
			if (!solver) pendingExecute = true;
		};
		if (widgetContainer) {
			teardown.addEventListener(
				widgetContainer,
				PROCAPTCHA_EXECUTE_EVENT,
				holdExecute,
			);
		}
		if (ModeEnum.invisible === config.mode) {
			teardown.addEventListener(
				document,
				PROCAPTCHA_EXECUTE_EVENT,
				holdExecute,
			);
		}

		// One mount, one frictionless call. The React version needed a
		// started-for-identity ref here because a host page recreating
		// `callbacks` (or the whole `config`) on every render re-fired the
		// effect; there is no re-render to guard against now, so mounting is
		// the trigger.
		void start();
	}

	return {
		destroy: () => {
			destroyed = true;
			teardown.run();
			clearSlot();
			banner.destroy();
			slot.parentNode?.removeChild(slot);
		},
	};
};
