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
import {
	clampToleranceToLadder,
	easePieceScaleForTouch,
	easeToleranceForTouch,
	resolveMaxEscalationLevel,
} from "@prosopo/captcha-severity";
import { DEFAULT_GEOMETRY } from "@prosopo/puzzle-assets";
import {
	ApiParams,
	BUNDLE_VERSION_HEADER,
	CaptchaType,
	type GetPuzzleCaptchaResponse,
	type RequestHeaders,
} from "@prosopo/types";
import type { ProviderEnvironment } from "@prosopo/types-env";
import type { AccessRulesStorage } from "@prosopo/user-access-policy";
import { getIpAddressFromComposite } from "../../compositeIpAddress.js";
import {
	MAX_DECOY_COVERAGE,
	MAX_DECOY_COVERAGE_TOUCH,
	capDecoyCountForCoverage,
} from "../../tasks/puzzle/puzzleDifficulty.js";
import {
	networkPuzzleKey,
	puzzleKeySecret,
	scramblePieceMask,
} from "../../tasks/puzzle/puzzleKey.js";
import {
	renderPuzzleBoardImages,
	renderPuzzleImages,
	resolveEscalatedPuzzleRenderSettings,
	resolvePuzzlePieceScaleRange,
	samplePuzzlePieceSize,
	tightestPuzzleTolerance,
} from "../../tasks/puzzle/puzzleRenderer.js";
import { deriveDevice } from "../../utils/devicePlatform.js";
import { isPuzzleImageSwitchAvailable } from "./getFrictionlessCaptchaChallenge/constants.js";
import {
	type ChallengeIssueContext,
	type IssuedChallenge,
	interactiveChallengeHandler,
} from "./interactiveCaptchaChallenge.js";
import { buildPuzzleMaintenanceResponse } from "./maintenanceModeResponses.js";

/** The first widget release that lifts the piece out of a board it is drawn on. */
const FIRST_BOARD_LIFTING_WIDGET = [3, 10, 12];

/**
 * Widgets older than {@link FIRST_BOARD_LIFTING_WIDGET} read only a separate
 * piece image. Pages open since before a release keep running them, so they
 * still get one.
 */
export const widgetLiftsPieceFromBoard = (headers: RequestHeaders): boolean => {
	const parts = (headers[BUNDLE_VERSION_HEADER.toLowerCase()] ?? "")
		.split(".")
		.map(Number);
	if (parts.length < 3 || parts.some(Number.isNaN)) return false;
	for (const [i, minimum] of FIRST_BOARD_LIFTING_WIDGET.entries()) {
		const part = parts[i] ?? 0;
		if (part !== minimum) return part > minimum;
	}
	return true;
};

/** Exported for unit testing only; the default export is the entry point. */
export const issuePuzzleChallenge = async ({
	tasks,
	user,
	dapp,
	origin,
	clientSettings,
	sessionRecord,
	trafficVerdict,
	provenance,
}: ChallengeIssueContext): Promise<
	IssuedChallenge<GetPuzzleCaptchaResponse>
> => {
	const challengeVerdict =
		trafficVerdict.kind === "challenge" ? trafficVerdict : undefined;

	// Is the user dragging with a finger? Re-derived from the live request
	// rather than read off the session, so the UA and the client hints come
	// from the connection actually being served. An escalated session carries
	// what the solve before it said about the device.
	const mobileVerdict = deriveDevice({
		userAgent: provenance.headers["user-agent"] ?? "",
		headers: provenance.headers,
		ipInfo: provenance.ipInfo,
		tcpMss: sessionRecord?.tcpMss,
		webView: sessionRecord?.webView,
		solve: sessionRecord?.solveDevice,
	}).mobile;
	// The ladder ceiling runs off `isMobile`; the floors below want a device
	// signal behind it. See `corroborated`.
	const easeForTouch = mobileVerdict.isMobile && mobileVerdict.corroborated;

	// The site's settings, the live trafficFilter verdict and the session's
	// escalation (a routing machine, an access rule or the score ladder) are
	// combined so the hardest of them wins: an escalation adds difficulty and
	// never takes away what the site or its traffic policy already serves.
	const trafficPuzzleTolerance =
		challengeVerdict?.puzzleTolerance === undefined
			? undefined
			: clampToleranceToLadder(
					challengeVerdict.puzzleTolerance,
					resolveMaxEscalationLevel(
						clientSettings?.settings?.puzzleMaxDifficulty,
						mobileVerdict.isMobile,
					),
				);
	const requestedTolerance = tightestPuzzleTolerance(
		trafficPuzzleTolerance,
		sessionRecord?.puzzleTolerance,
		clientSettings?.settings?.puzzleTolerance,
	);
	// The last point every source of difficulty is known, and so the only
	// place a per-device floor can cover all of them. See
	// TOUCH_MIN_TOLERANCE_PX.
	const tolerance =
		easeForTouch && requestedTolerance !== undefined
			? easeToleranceForTouch(requestedTolerance)
			: requestedTolerance;

	// Per-render tunables: asset defaults <- clientSettings.puzzle <- the
	// session's escalation <- the trafficFilter category override, with the
	// decoy counts taken as the largest any of them asked for. Missing
	// sub-fields fall through to the layer beneath.
	const puzzleLayers = [
		clientSettings?.settings?.puzzle,
		sessionRecord?.puzzle,
		challengeVerdict?.puzzleSettings,
	];
	const effectivePuzzleSettings = resolveEscalatedPuzzleRenderSettings(
		...puzzleLayers,
	);
	// Piece size is drawn per-challenge from the effective scale
	// range so a solver can't hard-code the expected silhouette
	// scale. Uses the same layered client / traffic-filter override
	// order as the render settings above, then the same per-device
	// floor as the tolerance.
	const pieceScaleRange = resolvePuzzlePieceScaleRange(...puzzleLayers);
	const effectivePieceSize = samplePuzzlePieceSize(
		easeForTouch ? easePieceScaleForTouch(pieceScaleRange) : pieceScaleRange,
	);
	// `decoyCount` and `pieceScale` are drawn from the band independently, so a
	// level can land on many large decoys and bury the background. Trim the
	// count against the piece size actually drawn, which is the only point both
	// are known. Touch takes the lower ceiling: `easePieceScaleForTouch` raises
	// the scale floor without lowering the count, so easing for touch otherwise
	// adds crowding rather than removing it.
	const renderedPuzzleSettings = {
		...effectivePuzzleSettings,
		decoyCount: capDecoyCountForCoverage({
			decoyCount: effectivePuzzleSettings.decoyCount,
			pieceSizePx: effectivePieceSize,
			backgroundWidth: DEFAULT_GEOMETRY.width,
			backgroundHeight: DEFAULT_GEOMETRY.height,
			maxCoverage: easeForTouch ? MAX_DECOY_COVERAGE_TOUCH : MAX_DECOY_COVERAGE,
		}),
	};
	const challenge = await tasks.puzzleCaptchaManager.getPuzzleCaptchaChallenge(
		user,
		dapp,
		origin,
		tolerance,
	);

	await tasks.db.storePuzzleCaptchaRecord({
		challenge: challenge.challenge,
		components: {
			requestedAtTimestamp: challenge.requestedAtTimestamp,
			userAccount: user,
			dappAccount: dapp,
		},
		targetX: challenge.targetX,
		targetY: challenge.targetY,
		originX: challenge.originX,
		originY: challenge.originY,
		tolerance: challenge.tolerance,
		providerSignature: challenge.providerSignature,
		ipAddress: provenance.ipAddress,
		headers: provenance.headers,
		ja4: provenance.ja4,
		sessionId: provenance.sessionId,
		ipInfo: provenance.ipInfo,
		fingerprintSummary: sessionRecord?.fingerprintSummary,
	});

	// Render AFTER the record is stored: the target must be durable
	// before it is expressed in pixels, so a crash between the two
	// cannot leave a challenge the user can see but the server cannot
	// score. Imagery is derived from the same target that was persisted.
	const placement = {
		targetX: challenge.targetX,
		targetY: challenge.targetY,
	};
	const images = widgetLiftsPieceFromBoard(provenance.headers)
		? await renderPuzzleBoardImages({
				placement,
				start: { x: challenge.originX, y: challenge.originY },
				settings: renderedPuzzleSettings,
				pieceSize: effectivePieceSize,
			})
		: await renderPuzzleImages({
				placement,
				start: { x: challenge.originX, y: challenge.originY },
				settings: renderedPuzzleSettings,
				pieceSize: effectivePieceSize,
			});
	let pieceDelivery: Pick<
		GetPuzzleCaptchaResponse,
		| ApiParams.piece
		| ApiParams.pieceMask
		| ApiParams.pieceMaskCheck
		| ApiParams.pieceUnderlay
	>;
	if ("mask" in images) {
		const scrambled = scramblePieceMask(
			images.mask,
			networkPuzzleKey(
				getIpAddressFromComposite(provenance.ipAddress),
				puzzleKeySecret(tasks.pair),
			),
			challenge.challenge,
		);
		pieceDelivery = {
			[ApiParams.pieceMask]: scrambled.mask,
			[ApiParams.pieceMaskCheck]: scrambled.check,
			[ApiParams.pieceUnderlay]: images.underlay,
		};
	} else {
		pieceDelivery = { [ApiParams.piece]: images.piece };
	}

	// A second write rather than an argument to storePuzzleCaptchaRecord: the
	// sampled piece size and the seeds only exist once the render has run, and
	// the record has to be durable before it. Losing this diagnostic must not
	// cost the user the solve, so a failure is only logged.
	await tasks.db
		.updatePuzzleCaptchaRecord(challenge.challenge, {
			render: {
				...(sessionRecord?.puzzleLevel !== undefined && {
					level: sessionRecord.puzzleLevel,
				}),
				pieceSize: images.pieceSize,
				geometry: {
					width: DEFAULT_GEOMETRY.width,
					height: DEFAULT_GEOMETRY.height,
					notchSize: DEFAULT_GEOMETRY.notchSize,
				},
				settings: {
					decoyCount: renderedPuzzleSettings.decoyCount,
					decoyEdgeDarkness: renderedPuzzleSettings.decoyEdgeDarkness,
					decoyBodyBrightness: renderedPuzzleSettings.decoyBodyBrightness,
					holeDarken: renderedPuzzleSettings.holeDarken,
					decoyHoleDarken: renderedPuzzleSettings.decoyHoleDarken,
					lookalikeDecoys: renderedPuzzleSettings.lookalikeDecoys,
				},
				backgroundSeed: images.backgroundSeed,
				renderSeed: images.renderSeed,
				renderer: images.rendererVersion,
			},
		})
		.catch((updateErr: unknown) => {
			tasks.logger.warn(() => ({
				err: updateErr,
				msg: "Failed to patch puzzle render inputs onto the challenge record",
			}));
		});

	return {
		logData: {
			tolerance: challenge.tolerance,
			pieceSize: images.pieceSize,
			// So the floors above can be calibrated against observed solve
			// rate per device class.
			mobileScore: mobileVerdict.score,
			mobileCorroborated: mobileVerdict.corroborated ? 1 : 0,
		},
		response: {
			[ApiParams.status]: "ok",
			[ApiParams.challenge]: challenge.challenge,
			[ApiParams.background]: images.background,
			...pieceDelivery,
			[ApiParams.pieceSize]: images.pieceSize,
			[ApiParams.originX]: challenge.originX,
			[ApiParams.originY]: challenge.originY,
			[ApiParams.timestamp]: challenge.requestedAtTimestamp.toString(),
			[ApiParams.signature]: {
				[ApiParams.provider]: {
					[ApiParams.challenge]: challenge.providerSignature,
				},
			},
			...(isPuzzleImageSwitchAvailable(clientSettings?.settings ?? {}) && {
				[ApiParams.imageSwitchAvailable]: true,
			}),
		},
	};
};

export default (
	env: ProviderEnvironment,
	userAccessRulesStorage: AccessRulesStorage,
) =>
	interactiveChallengeHandler(env, userAccessRulesStorage, {
		captchaType: CaptchaType.puzzle,
		label: "puzzle",
		manager: (tasks) => tasks.puzzleCaptchaManager,
		maintenanceResponse: buildPuzzleMaintenanceResponse,
		issue: issuePuzzleChallenge,
	});
