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

import type { Ti18n } from "@prosopo/locale";
import type {
	CaptchaType,
	InteractiveCaptchaType,
} from "../client/captchaType/captchaType.js";
import type { ProcaptchaClientConfigInput } from "../config/index.js";
import type { RandomProvider } from "../provider/api.js";
import type {
	BehavioralData,
	ClickEventPoint,
	MouseMovementPoint,
	PackedBehavioralData,
	ScrollEventPoint,
	TouchEventPoint,
} from "./behavioral.js";
import type { ChallengeMarkInput } from "./inputBatch.js";
import type { Account, Callbacks } from "./manager.js";

/**
 * Surface used by procaptcha-pow to hand off a verified-but-not-done user to
 * the frictionless wrapper, which then mounts the chosen image/puzzle widget
 * in place. Internal to the procaptcha-frictionless → procaptcha-pow flow —
 * dapps do not see this.
 *
 * `coords` are the trusted checkbox click position captured by the PoW widget
 * on its own checkbox tick. Forwarded so the escalated image/puzzle widget
 * can seed the same (x, y) into its salt — otherwise the escalation path
 * would silently record `coords[0] = [[0, 0]]` and drop the entry-point
 * telemetry the direct image/puzzle path preserves.
 */
export type ProcaptchaEscalationHandler = (
	captchaType: InteractiveCaptchaType,
	sessionId: string,
	coords?: { x: number; y: number },
) => void;

/**
 * `showRetry` asks the re-mounted widget to tell the user their last answer
 * was wrong, because the restart itself leaves no trace of it.
 */
export type FrictionlessRestartOptions = {
	showRetry?: boolean;
	// An execute() the old widget could not answer, for the new one to replay.
	pendingExecute?: boolean;
};

export type FrictionlessRestart = (
	options?: FrictionlessRestartOptions,
) => void;

// Generic behavioral data collectors for analytics
export type FrictionlessState = {
	provider: RandomProvider;
	userAccount: Account;
	restart: FrictionlessRestart;
	sessionId?: string;
	behaviorCollector1?: {
		start: () => void;
		stop: () => void;
		getData: () => MouseMovementPoint[];
		clear: () => void;
	};
	behaviorCollector2?: {
		start: () => void;
		stop: () => void;
		getData: () => TouchEventPoint[];
		clear: () => void;
	};
	behaviorCollector3?: {
		start: () => void;
		stop: () => void;
		getData: () => ClickEventPoint[];
		clear: () => void;
	};
	behaviorCollector4?: {
		start: () => void;
		stop: () => void;
		getData: () => ScrollEventPoint[];
		clear: () => void;
	};
	deviceCapability?: string;
	encryptBehavioralData?: (data: string) => Promise<string>;
	packBehavioralData?: (data: BehavioralData) => PackedBehavioralData;
	// Returns the encoded WASM SIMD CPU fingerprint readings (collected by
	// the catcher's prefetched benchmark), suitable for attaching to a
	// captcha solution body. Returns `undefined` if the benchmark hasn't
	// completed in time or SIMD isn't available — callers should treat
	// either case as "skip this signal". Never throws.
	getSimdReadings?: (timeoutMs?: number) => Promise<string | undefined>;
	markChallenge?: (mark: ChallengeMarkInput) => void;
	// Encoded honeypot question forwarded from the frictionless response.
	// The widget renders this into an off-screen hidden text input. If a
	// bot fills it, the value is sent back as `clientMetaData.hp` on
	// solution submission. Undefined when honeypot is disabled for the site.
	hp?: string;
	// Canonical Signature-Agent URL from the /frictionless response when
	// the request was Web Bot Auth verified. Only present when the response
	// carried `captchaType: authenticated`; consumed by the badge widget so
	// the operator can see which agent verified (e.g. "chatgpt.com").
	agent?: string;
	// Unscrambles puzzle pieces; see `GetFrictionlessCaptchaResponse.puzzleKey`.
	puzzleKey?: string;
};

export type ProcaptchaCallbacks = Partial<Callbacks>;

/**
 * The props for the Procaptcha component.
 */
export interface ReloadOptions {
	showRetry?: boolean;
	refresh?: boolean;
	// The challenge of the puzzle the user just answered wrongly. Sent with the
	// replacement request so the provider can judge the next puzzle on that
	// solve's device. Ignored on a refresh, which is not a wrong answer.
	retryOf?: string;
	switchToImage?: boolean;
	switchToPuzzle?: boolean;
}

/** The challenge type a user asked their refresh to switch to. */
export type RefreshSwitchTarget = CaptchaType.image | CaptchaType.puzzle;

export interface ProcaptchaProps {
	// the configuration for procaptcha
	config: ProcaptchaClientConfigInput;
	callbacks: ProcaptchaCallbacks;
	i18n?: Ti18n;
	frictionlessState?: FrictionlessState;
	// display an error message
	errorMessage?: string;
	container?: HTMLElement;
	// Set by ProcaptchaFrictionless so a verified solution that the provider
	// chose to escalate can be transitioned into the follow-up widget without
	// a full restart.
	onEscalate?: ProcaptchaEscalationHandler;
	// When true the widget calls manager.start() on mount instead of waiting
	// for a checkbox click. Set by ProcaptchaFrictionless after a PoW
	// escalation so the user doesn't have to click the checkbox a second time.
	autoStart?: boolean;
	// Called by the inner widget when the provider returns
	// NO_SESSION_FOUND on the challenge fetch. The frictionless
	// wrapper re-runs the frictionless flow to mint a new sessionId and
	// re-mounts the widget in place. Coords are the checkbox click position
	// the user already made — preserved so the retried submit still carries
	// real entry-point telemetry instead of (0, 0).
	onSessionInvalidated?: (x?: number, y?: number) => void;
	// When provided together with `autoStart`, the widget invokes
	// `manager.start(x, y)` on mount with these coordinates. Used by
	// ProcaptchaFrictionless to resume a fresh session after
	// `onSessionInvalidated` fires without asking the user to click the
	// checkbox a second time.
	startCoords?: { x: number; y: number };
	// Carries the puzzle's "Not quite — try again" state across a re-mount.
	// A wrong answer consumes the session, so the replacement challenge
	// arrives on a freshly mounted widget that has no memory of the miss;
	// without this the user is told to "Drag the piece to the target" as if
	// nothing had happened.
	startShowRetry?: boolean;
	// Carries an execute() across a re-mount, so a site that asked for a token
	// still gets one from the replacement widget.
	startPendingExecute?: boolean;
	// How many challenges in a row this user has had replaced, by a wrong
	// answer or a refresh, carried across re-mounts for the same reason.
	startReplacementCount?: number;
	// Called by the inner widget when it needs a replacement challenge: the
	// user pressed reload, or the puzzle rejected their answer. The
	// frictionless wrapper owns the response: the sessionId behind the
	// current challenge has already been consumed by the provider, so a
	// replacement challenge needs a replacement session. The wrapper re-runs
	// the frictionless flow and re-mounts the widget with `autoStart`, so the
	// user gets a new challenge rather than being dropped back to an unticked
	// checkbox. Coords are the checkbox click position the user already made,
	// preserved for the same reason as on `onSessionInvalidated`.
	// `showRetry` asks the re-mounted widget to keep the retry prompt up.
	// `refresh` marks the user asking for a different challenge rather than
	// getting one wrong, so the provider can count the refreshes.
	// `switchToImage` asks for that replacement to be an image challenge.
	// When absent the widget falls back to the manager's own reload behaviour.
	onReload?: (x?: number, y?: number, options?: ReloadOptions) => void;
	// Whether to offer "use audio instead"; set by the frictionless wrapper.
	audioAlternativeAvailable?: boolean;
	// The wrapper mints a fresh session and mounts the audio widget: the
	// provider consumed the visual challenge's session when it issued it.
	onRequestAudioAlternative?: () => void;
}
