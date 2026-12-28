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

// Widget for the `authenticated` captcha outcome — no user-facing challenge,
// just a visible acknowledgement that Web Bot Auth verification succeeded.
// Encodes a ProcaptchaToken with the sessionId as its commitmentId (matching
// what /client/authenticated/verify decodes) and fires `onHuman`: on mount in
// visible mode, and on execute() in invisible mode, where nothing is drawn.
// Like a solved PoW, the pass expires and the frictionless flow is re-run for
// a fresh session, so an agent that takes its time still submits a token the
// site's server accepts as recent.
//
// The token carries empty signature bags (`{provider: {}, user: {}}`) — the
// authenticated verify endpoint does not check the token's user or provider
// signatures because there was no captcha challenge to sign. Only the dApp
// server's signature on the timestamp is checked at verify time, and that
// is applied by the dApp on the way to /verify (not by the widget here).

import {
	PROCAPTCHA_EXECUTE_EVENT,
	type StaticComponent,
	createElement,
	createSvgElement,
	getDefaultEvents,
} from "@prosopo/procaptcha-common";
import {
	type Account,
	ApiParams,
	CaptchaType,
	DEFAULT_AUTHENTICATED_SESSION_VERIFIED_TIMEOUT,
	type FrictionlessRestart,
	type ProcaptchaCallbacks,
	type RandomProvider,
	encodeProcaptchaOutput,
} from "@prosopo/types";
import { type Theme, lightTheme, withAlpha } from "@prosopo/widget-skeleton";

export type AuthenticatedBadgeProps = {
	sessionId: string;
	agent?: string;
	dapp: string;
	userAccount: Account;
	provider: RandomProvider;
	callbacks: ProcaptchaCallbacks;
	theme?: Theme;
	labels?: AuthenticatedBadgeLabels;
	invisible?: boolean;
	// Receives a targeted execute() for this widget.
	widgetContainer?: HTMLElement;
	expiresInMs: number;
	restart: FrictionlessRestart;
};

export type AuthenticatedBadgeLabels = {
	verifiedAgent: string;
	trustedRequest: string;
};

const DEFAULT_LABELS: AuthenticatedBadgeLabels = {
	verifiedAgent: "Verified agent",
	trustedRequest: "Trusted request",
};

const displayHost = (agent?: string): string => {
	if (!agent) return "unknown";
	try {
		return new URL(agent).hostname;
	} catch {
		return agent;
	}
};

const buildLabel = (
	labels: AuthenticatedBadgeLabels,
	agent?: string,
): HTMLElement => {
	if (!agent) {
		// No Signature-Agent URL on the response — the operator's Allow rule
		// matched on a non-Web-Bot-Auth condition (IP CIDR, JA4, UA substring,
		// ASN, country). Fall back to generic copy so the operator isn't misled
		// about which qualifier fired.
		return createElement("span", {
			children: [createElement("strong", { text: labels.trustedRequest })],
		});
	}
	return createElement("span", {
		children: [
			createElement("strong", { text: labels.verifiedAgent }),
			document.createTextNode(`: ${displayHost(agent)}`),
		],
	});
};

const buildTick = (): SVGSVGElement => {
	const title = createSvgElement("title");
	title.textContent = "Verified";
	return createSvgElement("svg", {
		attributes: {
			width: "16",
			height: "16",
			viewBox: "0 0 24 24",
			fill: "none",
			stroke: "currentColor",
			"stroke-width": "2.5",
			"stroke-linecap": "round",
			"stroke-linejoin": "round",
			"aria-hidden": "true",
		},
		children: [
			title,
			createSvgElement("path", { attributes: { d: "M20 6L9 17l-5-5" } }),
		],
	});
};

export const mountAuthenticatedBadge = (
	container: HTMLElement,
	props: AuthenticatedBadgeProps,
): StaticComponent => {
	const { sessionId, agent, dapp, userAccount, provider, callbacks } = props;
	const { palette } = props.theme ?? lightTheme;
	const events = getDefaultEvents(callbacks);

	const badge = createElement("div", {
		style: {
			display: "inline-flex",
			alignItems: "center",
			gap: "8px",
			padding: "8px 12px",
			borderRadius: "6px",
			background: palette.primaryContainer.main,
			border: `1px solid ${withAlpha(palette.primary.main, 0.4)}`,
			color: palette.primaryContainer.contrastText,
			fontFamily:
				"-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
			fontSize: "13px",
			lineHeight: 1.4,
		},
		// No aria-label: it replaced the visible text, and said "Verified agent"
		// even for a trusted request.
		attributes: { role: "status" },
		children: [buildTick(), buildLabel(props.labels ?? DEFAULT_LABELS, agent)],
	});

	let expiryTimer: ReturnType<typeof setTimeout> | undefined;

	// The provider refuses a session past its verify window, measured from when
	// the session was minted, not from when the token was issued. An invisible
	// widget can sit for a long time before execute(), so a stale session is
	// swapped for a fresh one and the execute() handed to the replacement.
	const mintedAt = Date.now();
	const freshForMs = Math.min(
		props.expiresInMs,
		DEFAULT_AUTHENTICATED_SESSION_VERIFIED_TIMEOUT / 2,
	);

	const issueToken = () => {
		if (Date.now() - mintedAt >= freshForMs) {
			props.restart({ pendingExecute: true });
			return;
		}
		const token = encodeProcaptchaOutput({
			[ApiParams.providerUrl]: provider.provider.url,
			[ApiParams.user]: userAccount.account.address,
			[ApiParams.dapp]: dapp,
			// Verify endpoint reads commitmentId as the sessionId — reusing the
			// existing slot avoids a token codec bump for this one flow.
			[ApiParams.commitmentId]: sessionId,
			[ApiParams.timestamp]: Date.now().toString(),
			[ApiParams.signature]: {
				[ApiParams.provider]: {},
				[ApiParams.user]: {},
			},
			[ApiParams.captchaType]: CaptchaType.authenticated,
		});
		events.onHuman(token);
		if (expiryTimer === undefined) {
			expiryTimer = setTimeout(() => {
				events.onExpired();
				props.restart();
			}, props.expiresInMs);
		}
	};

	const executeTargets: EventTarget[] = [
		...(props.widgetContainer ? [props.widgetContainer] : []),
		...(props.invisible ? [document] : []),
	];
	for (const target of executeTargets) {
		target.addEventListener(PROCAPTCHA_EXECUTE_EVENT, issueToken);
	}

	if (!props.invisible) {
		container.appendChild(badge);
		issueToken();
	}

	return {
		update: () => undefined,
		destroy: () => {
			clearTimeout(expiryTimer);
			for (const target of executeTargets) {
				target.removeEventListener(PROCAPTCHA_EXECUTE_EVENT, issueToken);
			}
			badge.parentNode?.removeChild(badge);
		},
	};
};
