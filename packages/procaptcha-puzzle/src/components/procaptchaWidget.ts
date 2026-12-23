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

import { toProsopoError, toPublicError } from "@prosopo/common";
import {
	createTranslator,
	loadI18next,
	localiseError,
	toCallbackError,
} from "@prosopo/locale";
import {
	type Activation,
	type CheckboxProps,
	type Component,
	type HoneypotComponent,
	PROCAPTCHA_EXECUTE_EVENT,
	type ProcaptchaStateHandle,
	type SolutionSubmitOutcome,
	Teardown,
	audioAlternativeOffer,
	buildUpdateState,
	createElement,
	createProcaptchaState,
	createRenderScheduler,
	mountHoneypot,
	mountWidgetCheckbox,
} from "@prosopo/procaptcha-common";
import {
	type GetPuzzleCaptchaResponse,
	ModeEnum,
	type ProcaptchaProps,
	type ProcaptchaState,
	type PuzzleEvent,
	type ReloadOptions,
} from "@prosopo/types";
import { createTheme } from "@prosopo/widget-skeleton";
import { Manager } from "../services/Manager.js";
import type { PuzzleChallengeWithPiece } from "../services/pieceMask.js";
import { type PuzzleCanvasProps, mountPuzzleCanvas } from "./puzzleCanvas.js";

// Wrong answers and refreshes in a row before the switch to an image
// challenge shows its tooltip without a hover.
const IMAGE_SWITCH_HIGHLIGHT_AFTER = 2;

type PuzzlePhase = "checkbox" | "dragging" | "submitting";

export interface ProcaptchaPuzzleHandle {
	destroy(): void;
}

export const mountProcaptchaPuzzleWidget = (
	container: HTMLElement,
	props: ProcaptchaProps,
): ProcaptchaPuzzleHandle => {
	const teardown = new Teardown();
	const config = props.config;
	const i18n = props.i18n;
	const frictionlessState = props.frictionlessState; // Set up Session ID and Provider if they exist
	const callbacks = props.callbacks || {};
	const translator = createTranslator(i18n);
	const isInvisible = ModeEnum.invisible === config.mode;

	const store: ProcaptchaStateHandle = createProcaptchaState();
	let loading = false;
	let puzzlePhase: PuzzlePhase = "checkbox";
	let challengeData: PuzzleChallengeWithPiece | null = null;
	// A re-mint after a wrong answer builds a brand new widget, so the miss is
	// only still on screen if the wrapper hands it back to us.
	let showRetry = true === props.startShowRetry;
	let lastError: ProcaptchaState["error"] = store.state.error;
	// See procaptcha-pow's widget — same session-invalidation recovery contract
	// with coords preservation across a re-mint.
	let lastCoords: { x: number; y: number } | null = null;
	let sessionInvalidatedFired = false;

	let honeypot: HoneypotComponent | undefined;
	let checkbox: Component<CheckboxProps> | undefined;
	let puzzle: Component<PuzzleCanvasProps> | undefined;

	// get the state update mechanism
	const updateState = buildUpdateState(store.state, store.update);

	// A frictionless session is single-use, so a replacement challenge needs a
	// new one, which the wrapper mints when asked through `onReload`.
	const remintsSession =
		undefined !== frictionlessState?.sessionId && undefined !== props.onReload;

	const manager = Manager(
		config,
		store.state,
		updateState,
		callbacks,
		frictionlessState,
		() => honeypot?.getValue(),
		{ widgetReloadsOnFailure: remintsSession, onEscalate: props.onEscalate },
	);

	const root = createElement("div");
	container.appendChild(root);

	if (frictionlessState?.hp) {
		honeypot = mountHoneypot(root, { encodedQuestion: frictionlessState.hp });
	}

	const handlePuzzleComplete = async (
		finalX: number,
		finalY: number,
		puzzleEvents: PuzzleEvent[],
	): Promise<void> => {
		puzzlePhase = "submitting";
		scheduler.schedule();

		let outcome: SolutionSubmitOutcome = "failed";
		try {
			outcome = await manager.submitSolution(finalX, finalY, puzzleEvents);
		} catch (error) {
			callbacks.onError?.(
				toCallbackError(
					translator.i18n,
					toPublicError(toProsopoError(error, "PUZZ-7"), "FRONTEND_ERROR"),
				),
			);
		}

		// The wrapper is mounting the follow-up challenge in our place.
		if (outcome === "escalated") return;

		if (outcome === "verified") {
			puzzlePhase = "checkbox";
			challengeData = null;
			showRetry = false;
			loading = false;
			scheduler.schedule();
			return;
		}

		// Failed — show retry message and fetch a new challenge
		const failedChallenge = challengeData?.challenge;
		showRetry = true;
		puzzlePhase = "dragging";
		scheduler.schedule();

		await replaceChallenge({
			showRetry: true,
			...(failedChallenge && { retryOf: failedChallenge }),
		});
	};

	const replaceChallenge = async (options: ReloadOptions): Promise<void> => {
		// A frictionless session is single-use: the provider consumed it when it
		// issued the current puzzle, so asking `manager.start()` for a
		// replacement on the same sessionId can only ever come back
		// NO_SESSION_FOUND — a wasted round trip that surfaces an error
		// on the checkbox before the wrapper recovers. Go straight to the
		// re-mint instead; the wrapper mints a new session and re-mounts us with
		// `autoStart`, so a fresh puzzle appears in place.
		if (remintsSession) {
			puzzlePhase = "submitting";
			scheduler.schedule();
			props.onReload?.(lastCoords?.x, lastCoords?.y, options);
			return;
		}

		try {
			const newChallenge = await manager.start();
			if (newChallenge) {
				challengeData = newChallenge;
				puzzlePhase = "dragging";
			} else {
				// Couldn't get new challenge, fall back to checkbox
				puzzlePhase = "checkbox";
				challengeData = null;
				showRetry = false;
			}
		} catch {
			puzzlePhase = "checkbox";
			challengeData = null;
			showRetry = false;
		}
		loading = false;
		scheduler.schedule();
	};

	// Refreshing is not a wrong answer, so it drops any retry prompt rather
	// than carrying it onto the new puzzle.
	const handleRefresh = () => {
		if ("dragging" !== puzzlePhase) {
			return;
		}
		callbacks.onReload?.();
		showRetry = false;
		puzzlePhase = "submitting";
		scheduler.schedule();
		void replaceChallenge({ refresh: true });
	};

	const handleSwitchToImage = () => {
		if ("dragging" !== puzzlePhase) {
			return;
		}
		callbacks.onReload?.();
		showRetry = false;
		puzzlePhase = "submitting";
		scheduler.schedule();
		void replaceChallenge({ refresh: true, switchToImage: true });
	};

	const canSwitchToImage = (challenge: GetPuzzleCaptchaResponse): boolean =>
		true === challenge.imageSwitchAvailable && remintsSession;

	// Dismissing returns to the checkbox; clicking away is not a wrong answer.
	const handleDismiss = () => {
		puzzlePhase = "checkbox";
		challengeData = null;
		showRetry = false;
		loading = false;
		scheduler.schedule();
	};

	const puzzleProps = (
		challenge: PuzzleChallengeWithPiece,
	): PuzzleCanvasProps => ({
		nonce: config.nonce,
		originX: challenge.originX,
		originY: challenge.originY,
		background: challenge.background,
		piece: challenge.piece,
		pieceSize: challenge.pieceSize,
		challengeId: challenge.challenge,
		markChallenge: frictionlessState?.markChallenge,
		onComplete: (finalX: number, finalY: number, events: PuzzleEvent[]) => {
			void handlePuzzleComplete(finalX, finalY, events);
		},
		showRetry,
		submitting: "submitting" === puzzlePhase,
		theme: createTheme(config.theme, config),
		translator,
		placement: config.placement,
		anchor: props.container,
		onDismiss: handleDismiss,
		audioAlternative: audioAlternativeOffer(
			props,
			translator.isReady() ? translator.t("WIDGET.AUDIO_ALTERNATIVE") : "",
		),
		onRefresh: handleRefresh,
		...(canSwitchToImage(challenge) && {
			onSwitchToImage: handleSwitchToImage,
			imageSwitchHighlighted:
				(props.startReplacementCount ?? 0) >= IMAGE_SWITCH_HIGHLIGHT_AFTER,
		}),
	});

	const runErrorEffect = () => {
		if (store.state.error === lastError) {
			return;
		}
		lastError = store.state.error;
		if (!store.state.error) {
			return;
		}
		loading = false;
		puzzlePhase = "checkbox";
		challengeData = null;
		showRetry = false;
		if (store.state.error.code !== "NO_SESSION_FOUND") {
			return;
		}
		// Suppressed only when something is actually going to re-mint: this is
		// an internal recovery signal, not something the user should read, so
		// hold the spinner rather than paint a support code that is about to
		// stop being true. Clearing it re-enters this effect once, which returns
		// at the `!error` guard. With no recovery route the error stands — a
		// spinner that never resolves is worse than a message.
		const willRecover =
			(props.onSessionInvalidated && !sessionInvalidatedFired) ||
			undefined !== frictionlessState;
		if (willRecover) {
			loading = true;
			store.update({ error: undefined });
		}
		if (props.onSessionInvalidated && !sessionInvalidatedFired) {
			sessionInvalidatedFired = true;
			props.onSessionInvalidated(lastCoords?.x, lastCoords?.y);
			return;
		}
		if (frictionlessState) {
			const timer = setTimeout(() => {
				frictionlessState.restart();
			}, 100);
			teardown.add(() => clearTimeout(timer));
		}
	};

	const render = () => {
		runErrorEffect();

		// Puzzle overlay — shown in both visible and invisible modes once a
		// challenge has been fetched; puzzle is inherently interactive.
		const showOverlay =
			("dragging" === puzzlePhase || "submitting" === puzzlePhase) &&
			null !== challengeData;

		if (showOverlay && null !== challengeData) {
			if (undefined === puzzle) {
				puzzle = mountPuzzleCanvas(puzzleProps(challengeData));
			} else {
				puzzle.update(puzzleProps(challengeData));
			}
		} else {
			puzzle?.destroy();
			puzzle = undefined;
		}

		checkbox?.update(checkboxProps());
	};

	const scheduler = createRenderScheduler(render);

	const checkboxProps = (): CheckboxProps => ({
		nonce: config.nonce,
		checked: store.state.isHuman,
		theme: createTheme(config.theme, config),
		labelText: translator.isReady() ? translator.t("WIDGET.I_AM_HUMAN") : "",
		error: store.state.error
			? localiseError(translator.i18n, store.state.error)
			: undefined,
		loadingText: translator.t("WIDGET.CHECKING", {
			defaultValue: "Checking that you are human",
		}),
		loading: loading || "submitting" === puzzlePhase,
		onChange: async ({ x, y }: Activation): Promise<void> => {
			if (loading) {
				return;
			}
			loading = true;
			showRetry = false;
			scheduler.schedule();

			lastCoords = { x, y };
			try {
				const challenge = await manager.start(x, y);

				if (challenge) {
					challengeData = challenge;
					puzzlePhase = "dragging";
				}
			} catch (error) {
				// The manager reports failures through state.error; rethrowing here
				// only produces an unhandled rejection, since nothing awaits this
				// handler.
				callbacks.onError?.(
					toCallbackError(
						translator.i18n,
						toPublicError(toProsopoError(error, "PUZZ-8"), "FRONTEND_ERROR"),
					),
				);
			} finally {
				// A rejected start would otherwise leave the spinner up for good,
				// with no way back to the checkbox for the user.
				loading = false;
				scheduler.schedule();
			}
		},
	});

	// Checkbox — only in visible mode. Invisible mode is driven by the host
	// page's execute() call (e.g. on form submit).
	if (!isInvisible) {
		checkbox = mountWidgetCheckbox(root, checkboxProps());
	}

	teardown.add(scheduler.cancel);
	teardown.add(store.subscribe(scheduler.schedule));
	teardown.add(translator.subscribe(scheduler.schedule));

	// A bare execute() reaches every invisible widget via document. A targeted
	// execute() is dispatched on this widget's container and works in either
	// mode, which is what lets a bound button drive a visible widget. Either
	// way it fetches a challenge and drives the puzzle UI through the same
	// phase transitions as the visible checkbox flow.
	// Host pages that poll execute() until open-callback fires would otherwise
	// swap the puzzle out from under a user who is still dragging it.
	const handleExecute = () => {
		void (async () => {
			if (loading || "checkbox" !== puzzlePhase) {
				return;
			}
			loading = true;
			showRetry = false;
			scheduler.schedule();
			try {
				const challenge = await manager.start();
				if (challenge) {
					challengeData = challenge;
					puzzlePhase = "dragging";
				}
			} catch (error) {
				callbacks.onError?.(
					toCallbackError(
						translator.i18n,
						toPublicError(toProsopoError(error, "PUZZ-9"), "FRONTEND_ERROR"),
					),
				);
			} finally {
				loading = false;
				scheduler.schedule();
			}
		})();
	};

	if (props.container) {
		teardown.addEventListener(
			props.container,
			PROCAPTCHA_EXECUTE_EVENT,
			handleExecute,
		);
	}
	if (isInvisible) {
		teardown.addEventListener(
			document,
			PROCAPTCHA_EXECUTE_EVENT,
			handleExecute,
		);
	}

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

	if (props.autoStart) {
		loading = true;
		// Deliberately not cleared: an autoStart mount is how a re-mint after a
		// wrong answer arrives, and `startShowRetry` says whether it was one.
		const coords = props.startCoords;
		lastCoords = coords ?? null;
		scheduler.schedule();
		manager.start(coords?.x ?? 0, coords?.y ?? 0).then(
			(challenge: PuzzleChallengeWithPiece | undefined) => {
				if (challenge) {
					challengeData = challenge;
					puzzlePhase = "dragging";
				}
				loading = false;
				scheduler.schedule();
			},
			() => {
				loading = false;
				scheduler.schedule();
			},
		);
	}

	render();

	return {
		destroy: () => {
			manager.dispose();
			teardown.run();
			puzzle?.destroy();
			checkbox?.destroy();
			honeypot?.destroy();
			root.parentNode?.removeChild(root);
		},
	};
};

export default mountProcaptchaPuzzleWidget;
