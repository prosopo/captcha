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
	array,
	boolean,
	nativeEnum,
	number,
	object,
	type output,
	record,
	string,
	unknown,
	z,
} from "zod";
import { ModeEnum } from "../config/mode.js";
import {
	DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT,
	DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT,
} from "../config/timeouts.js";
import {
	FONT_FAMILY_LIST,
	HEX_COLOUR,
	type ProcaptchaSiteAppearance,
} from "../procaptcha-bundle/index.js";
import {
	CaptchaType,
	type ChallengeCaptchaType,
} from "./captchaType/captchaType.js";
import { SelectableCaptchaTypeSpec } from "./captchaType/captchaTypeSpec.js";
import { SiteverifySettingsSchema } from "./siteverify.js";
import { Tier } from "./user.js";

export const captchaTypeDefault = CaptchaType.frictionless;
export const domainsDefault: string[] = [];

/**
 * Lower rung of the frictionless score ladder: at or below this a session
 * passes silently to PoW, above it the user is asked to drag a puzzle.
 *
 * Same value `frictionlessThreshold` carried when it was a bare number, so
 * moving to the ladder is a shape change and not a routing change — nobody
 * who passes frictionlessly today stops passing.
 */
export const frictionlessPuzzleThresholdDefault = 0.5;

/**
 * Upper rung: at or above this the user gets an image captcha instead.
 *
 * Deliberately allowed above 1 by the schema, unlike the lower rung: the
 * score compared against it is a total that server-side penalties add to,
 * and it is expected to exceed 1.
 */
export const frictionlessImageThresholdDefault = 1.0;

export const powDifficultyDefault = 4;
export const imageThresholdDefault = 0.8;
export const imageMaxRoundsDefault = 32;
// Floor on image rounds. Matches the floor that was previously only
// hard-coded (the provider's `captchas.solved.count` default and the
// `Math.max(2, …)` inside `timestampDecayFunction`), so leaving it unset
// preserves existing behaviour.
export const imageMinRoundsDefault = 2;
export const puzzleToleranceDefault = 15;

/**
 * Ceiling on the puzzle difficulty ladder for a site, in ladder levels.
 *
 * The puzzle equivalent of `imageMaxRounds`. An escalated session samples its
 * render settings from a difficulty band, and a sampled band sets EVERY knob —
 * so while the ladder is active the site's own `puzzle` block and
 * `puzzleTolerance` are not consulted at all. That is intended for a site
 * using escalation, and wrong for a site that has deliberately configured an
 * easier puzzle and expects to get it.
 *
 * `0` pins the site to level 0, which is the documented "nothing escalated"
 * case: the session is left bare and the site's own settings render every
 * time. Higher values cap how far automatic escalation may climb.
 *
 * The default matches `MAX_AUTO_ESCALATION_LEVEL` in `@prosopo/captcha-severity`,
 * and the maximum matches that package's ladder length. Those live there
 * because the ladder does, and this package deliberately does not depend on it
 * — `puzzleMaxDifficultyMatchesLadder` in @prosopo/provider pins the pair so
 * they cannot drift.
 */
export const puzzleMaxDifficultyDefault = 3;
export const puzzleMaxDifficultyMax = 4;

export const ipDetectorRiskWeightDefault = 0;

// Puzzle render defaults, mirrored from `packages/puzzle-assets`'s
// `DEFAULT_RENDER_SETTINGS`. Kept here so the schema layer owns the
// authoritative bounds and defaults; the renderer just receives resolved
// values from the provider.
export const puzzleDecoyCountDefault = 3;
export const puzzleDecoyEdgeDarknessDefault = 12;
export const puzzleDecoyBodyBrightnessDefault = 4;
export const puzzleHoleDarkenDefault = 0.55;
// Multiplier on decoy pixels, mirroring `holeDarken` for the real cut.
// Lower = darker decoys. Kept looser than `holeDarken` so the real hole is
// still the deepest region on the frame; too close and humans can't tell,
// too far and a solver keys on brightness alone.
export const puzzleDecoyHoleDarkenDefault = 0.84;
// Decoys that copy the real piece's outline. None by default, so the piece
// matches only the real hole; the difficulty ladder adds them.
export const puzzleLookalikeDecoysDefault = 0;
// Piece size as a fraction of the background width. The provider draws a
// fresh value from [min, max] per challenge so a solver can't hard-code
// the expected silhouette scale. Defaults preserve the historical 44px
// minimum (44/300 ≈ 0.147) and open the top end to 90% of the frame; a
// piece is allowed to overhang the background — the cut is clipped.
export const puzzlePieceScaleMinDefault = 0.15;
export const puzzlePieceScaleMaxDefault = 0.45;

// Must match `DEFAULT_RENDER_SETTINGS` in @prosopo/audio-assets. Tuned for
// intelligibility rather than difficulty: this is the accessibility path.
export const audioDigitCountDefault = 5;
export const audioNoiseSnrDbDefault = 14;
export const audioBabbleGainDefault = 0.16;
export const audioBabbleVoicesDefault = 2;
export const audioReverbMixDefault = 0.12;
export const audioGapMsDefault = 220;
// Must match `DEFAULT_RENDER_SETTINGS` in @prosopo/icon-order-assets.
export const iconOrderTargetCountDefault = 3;
export const iconOrderDecoyCountDefault = 4;
// A multiple of the clicked icon's own size, not pixels like
// `puzzleTolerance`: icon sizes are jittered, and a fixed pixel radius would
// make the smaller icons harder to hit.
export const iconOrderToleranceDefault = 0.75;

// Field-level schemas hoisted so `TrafficFilterSchema` per-category
// challenge policies validate captcha parameters with the same bounds as
// the site-wide defaults on `ClientSettingsSchema`. Do not redefine these
// bounds elsewhere — reuse the hoisted schemas.
export const powDifficultyFieldSchema = number().positive().min(1).max(10);
export const imageThresholdFieldSchema = number().min(0).max(1);

// Tarpit: bytes of incompressible padding the provider appends to a PoW or
// image challenge issuance response for this traffic category. Puzzle,
// icon-order and audio challenges are never padded. The bytes are generated
// provider-side into the response only — never persisted, never client-set —
// so a category can be made expensive to solve at scale without touching the
// stored session. Capped at 5 MiB so a misconfiguration (or an attacker who
// deliberately trips it) cannot be turned into an unbounded amplifier.
export const MAX_PAD_BYTES = 5 * 1024 * 1024;
export const padBytesFieldSchema = number().int().min(0).max(MAX_PAD_BYTES);

/**
 * The frictionless score ladder. Two rungs cutting the score line into three
 * bands: PoW at or below the puzzle rung, puzzle between the two, image at or
 * above the image rung.
 *
 * This replaces the bare `frictionlessThreshold: number`, which could only
 * express "pass or image". A number is still accepted on the way in and lifted
 * into the puzzle rung — see the preprocess below — because documents written
 * before the migration are still out there, and a settings blob that fails to
 * parse would take the whole site down rather than degrade.
 */
export const FrictionlessThresholdSchema = z.preprocess(
	(raw) =>
		typeof raw === "number" ? { frictionlessPuzzleThreshold: raw } : raw,
	object({
		frictionlessPuzzleThreshold: number()
			.min(0)
			.max(1)
			.optional()
			.default(frictionlessPuzzleThresholdDefault),
		// Not capped at 1, unlike the rung below it — see the default's note.
		frictionlessImageThreshold: number()
			.min(0)
			.optional()
			.default(frictionlessImageThresholdDefault),
	}).refine(
		(t) => t.frictionlessImageThreshold >= t.frictionlessPuzzleThreshold,
		{
			message:
				"frictionlessImageThreshold must be >= frictionlessPuzzleThreshold — the image band sits above the puzzle band",
			path: ["frictionlessImageThreshold"],
		},
	),
);

export type IFrictionlessThreshold = output<typeof FrictionlessThresholdSchema>;

/** The ladder every site gets when it has never configured one. */
export const frictionlessThresholdDefault: IFrictionlessThreshold = {
	frictionlessPuzzleThreshold: frictionlessPuzzleThresholdDefault,
	frictionlessImageThreshold: frictionlessImageThresholdDefault,
};

/**
 * Which challenge types the frictionless flow may serve on this site.
 *
 * PoW is deliberately absent and is always available: it is the terminal
 * fallback of the decision machine and the only type with no interaction
 * requirement, so a site with all of these off still has a way to challenge.
 *
 * This is a hard constraint on OUTPUT, not a hint. A site with `image: false`
 * must never be served an image captcha by any path — score ladder, access
 * policy, traffic filter, routing machine, detector rule or escalation. See
 * `coerceToEnabledCaptchaType` in the provider, which is applied at the two
 * points a session's captchaType is decided.
 *
 * Expressing "no image" here rather than as an unreachable
 * `frictionlessImageThreshold` keeps the intent explicit: the rung is a score
 * boundary, and a site that wants image off should not have to encode that as
 * a threshold nobody can reach.
 */
export const FrictionlessTypesSchema = object({
	image: boolean().optional().default(true),
	puzzle: boolean().optional().default(true),
	iconOrder: boolean().optional().default(true),
});

export type IFrictionlessTypes = output<typeof FrictionlessTypesSchema>;

export const frictionlessTypesDefault: IFrictionlessTypes = {
	image: true,
	puzzle: true,
	iconOrder: true,
};

/**
 * Read a stored `frictionlessTypes` into a complete set.
 *
 * Tolerates `undefined` (a client record written before the field existed)
 * and a partial object, so a provider handed an older settings blob keeps
 * serving image and puzzle rather than silently narrowing to PoW.
 */
export const resolveFrictionlessTypes = (
	configured: Partial<IFrictionlessTypes> | undefined | null,
): Required<IFrictionlessTypes> => ({
	image: configured?.image ?? frictionlessTypesDefault.image,
	puzzle: configured?.puzzle ?? frictionlessTypesDefault.puzzle,
	iconOrder: configured?.iconOrder ?? frictionlessTypesDefault.iconOrder,
});

/**
 * Prosopo-controlled switches for whether a captcha type may be served on a
 * site at all. Set by Prosopo staff, never by the site owner, and outranks
 * every other selector: the configured `captchaType`, `frictionlessTypes`,
 * access policies, traffic filter, routing machines and escalation.
 *
 * Each key is optional with no stored default, so a record that never had a
 * flag set keeps whatever `captchaTypeFeatureFlagDefaults` says for that type.
 * A new gated type adds a key here and a default there.
 */
export const CaptchaTypeFeatureFlagsSchema = object({
	[CaptchaType.puzzle]: boolean().optional(),
	[CaptchaType.iconOrder]: boolean().optional(),
	[CaptchaType.audio]: boolean().optional(),
});

export type ICaptchaTypeFeatureFlags = output<
	typeof CaptchaTypeFeatureFlagsSchema
>;

export type FeatureFlaggedCaptchaType = Extract<
	CaptchaType,
	keyof ICaptchaTypeFeatureFlags
>;

export const captchaTypeFeatureFlagDefaults: Required<ICaptchaTypeFeatureFlags> =
	{
		[CaptchaType.puzzle]: true,
		[CaptchaType.iconOrder]: false,
		[CaptchaType.audio]: false,
	};

const isFeatureFlaggedCaptchaType = (
	captchaType: CaptchaType,
): captchaType is FeatureFlaggedCaptchaType =>
	captchaType in captchaTypeFeatureFlagDefaults;

/**
 * Where a tier's defaults differ from `captchaTypeFeatureFlagDefaults`. Only
 * an unset flag takes these: a site's own setting always wins.
 *
 * Free sites may be served icon order so the routing machine can send them a
 * share of it. Nothing picks icon order unless asked to, so this changes
 * nothing for a free site until a routing rule or its owner does.
 */
export const captchaTypeFeatureFlagTierDefaults: Readonly<
	Partial<Record<Tier, ICaptchaTypeFeatureFlags>>
> = {
	[Tier.Free]: { [CaptchaType.iconOrder]: true },
};

/** Types without a feature flag are always enabled. */
export const isCaptchaTypeFeatureEnabled = (
	captchaType: CaptchaType,
	flags: ICaptchaTypeFeatureFlags | undefined | null,
	tier?: Tier,
): boolean =>
	isFeatureFlaggedCaptchaType(captchaType)
		? (flags?.[captchaType] ??
			(tier && captchaTypeFeatureFlagTierDefaults[tier]?.[captchaType]) ??
			captchaTypeFeatureFlagDefaults[captchaType])
		: true;

/**
 * The interactive challenge types a site may be served: the site owner's
 * `frictionlessTypes` narrowed by Prosopo's captcha type feature flags.
 * PoW is always allowed, as in `frictionlessTypes`.
 */
export const resolveAllowedCaptchaTypes = (
	settings:
		| {
				frictionlessTypes?: Partial<IFrictionlessTypes> | null;
				captchaTypeFeatureFlags?: ICaptchaTypeFeatureFlags | null;
		  }
		| undefined
		| null,
	tier?: Tier,
): Required<IFrictionlessTypes> => {
	const preferred = resolveFrictionlessTypes(settings?.frictionlessTypes);
	const flags = settings?.captchaTypeFeatureFlags;
	return {
		image: preferred.image,
		puzzle:
			preferred.puzzle &&
			isCaptchaTypeFeatureEnabled(CaptchaType.puzzle, flags, tier),
		iconOrder:
			preferred.iconOrder &&
			isCaptchaTypeFeatureEnabled(CaptchaType.iconOrder, flags, tier),
	};
};

/**
 * Prosopo-controlled switches for widget behaviour on a site. Like
 * `captchaTypeFeatureFlags`, set by Prosopo staff and never by the site
 * owner, with no stored default: `widgetFeatureFlagDefaults` decides.
 */
export const WidgetFeatureFlagsSchema = object({
	// Offer a control on the puzzle that swaps it for an image challenge.
	puzzleImageSwitch: boolean().optional(),
});

export type IWidgetFeatureFlags = output<typeof WidgetFeatureFlagsSchema>;

export type WidgetFeature = keyof IWidgetFeatureFlags;

export const widgetFeatureFlagDefaults: Required<IWidgetFeatureFlags> = {
	puzzleImageSwitch: false,
};

export const isWidgetFeatureEnabled = (
	feature: WidgetFeature,
	flags: IWidgetFeatureFlags | undefined | null,
): boolean => flags?.[feature] ?? widgetFeatureFlagDefaults[feature];

const hexColourSchema = string().regex(HEX_COLOUR);

/**
 * The widget look a site owner saves in the portal. Published to the site's
 * folder on the widget CDN, where the hosted bundle reads it.
 */
export const SiteAppearanceSchema = object({
	theme: z.enum(["light", "dark"]).optional(),
	shape: z.enum(["rounded", "square"]).optional(),
	font: string().trim().max(200).regex(FONT_FAMILY_LIST).optional(),
	palette: object({
		primary: hexColourSchema.optional(),
		surface: hexColourSchema.optional(),
		background: hexColourSchema.optional(),
		text: hexColourSchema.optional(),
		textSecondary: hexColourSchema.optional(),
		border: hexColourSchema.optional(),
		error: hexColourSchema.optional(),
	}).optional(),
}) satisfies z.ZodType<ProcaptchaSiteAppearance>;

export type ISiteAppearance = output<typeof SiteAppearanceSchema>;

/**
 * Read a stored `frictionlessThreshold` into a complete ladder.
 *
 * The single place that knows how to interpret the pre-ladder shape. Records
 * are migrated in the background rather than in lockstep with the deploy, so
 * both the provider and the portal API can be handed a bare number; it means
 * what it always meant, the puzzle rung, and the image rung falls back to its
 * default. The image rung is never allowed below the puzzle rung, which would
 * otherwise invert the ladder and puzzle the worst traffic.
 */
export const resolveFrictionlessThreshold = (
	configured: IFrictionlessThreshold | number | null | undefined,
): IFrictionlessThreshold => {
	const raw: Partial<IFrictionlessThreshold> =
		typeof configured === "number"
			? { frictionlessPuzzleThreshold: configured }
			: (configured ?? {});
	const frictionlessPuzzleThreshold =
		raw.frictionlessPuzzleThreshold ?? frictionlessPuzzleThresholdDefault;
	return {
		frictionlessPuzzleThreshold,
		frictionlessImageThreshold: Math.max(
			frictionlessPuzzleThreshold,
			raw.frictionlessImageThreshold ?? frictionlessImageThresholdDefault,
		),
	};
};
export const imageMaxRoundsFieldSchema = number().int().min(2);
// Deliberately looser than the max at the bottom end: a site may want to
// serve a single round, but no site may cap itself below 2. `min <= max` is
// enforced across the pair on `ClientSettingsSchema`.
export const imageMinRoundsFieldSchema = number().int().min(1);
// The floor is the hardest band's tightest tolerance in
// `PUZZLE_DIFFICULTY_LEVELS` (`@prosopo/captcha-severity`); anything lower is
// off the calibrated ladder.
export const PUZZLE_TOLERANCE_MIN = 6;
export const puzzleToleranceFieldSchema = number()
	.int()
	.min(PUZZLE_TOLERANCE_MIN)
	.max(1000);
// Accounts stored before the floor existed hold lower values; clamping keeps
// those accounts loadable instead of failing the whole document.
const trafficFilterPuzzleToleranceSchema = number()
	.int()
	.max(1000)
	.transform((value) => Math.max(value, PUZZLE_TOLERANCE_MIN));
export const puzzleMaxDifficultyFieldSchema = number()
	.int()
	.min(0)
	.max(puzzleMaxDifficultyMax);
export const puzzleDecoyCountFieldSchema = number().int().min(0).max(200);
export const puzzleDecoyEdgeDarknessFieldSchema = number().int().min(0).max(40);
export const puzzleDecoyBodyBrightnessFieldSchema = number()
	.int()
	.min(-20)
	.max(20);
export const puzzleHoleDarkenFieldSchema = number().min(0).max(1);
export const puzzleDecoyHoleDarkenFieldSchema = number().min(0).max(1);
export const puzzleLookalikeDecoysFieldSchema = number().int().min(0).max(200);
// Bounds are wider than the defaults so operators can pin the piece to a
// fixed size (min == max) or explore the full frame. Cross-field
// `min <= max` is enforced on the containing object schema.
export const puzzlePieceScaleFieldSchema = number().min(0.05).max(0.95);
// Past 8 digits a spoken sequence outruns most listeners' working memory.
export const audioDigitCountFieldSchema = number().int().min(3).max(8);
// Below about 3 dB the noise drowns the speech.
export const audioNoiseSnrDbFieldSchema = number().min(3).max(60);
export const audioBabbleGainFieldSchema = number().min(0).max(0.6);
export const audioBabbleVoicesFieldSchema = number().int().min(0).max(4);
export const audioReverbMixFieldSchema = number().min(0).max(0.6);
export const audioGapMsFieldSchema = number().int().min(0).max(1500);

/** Partial overrides of the audio-assets `DEFAULT_RENDER_SETTINGS`. */
export const AudioSettingsSchema = object({
	digitCount: audioDigitCountFieldSchema.optional(),
	noiseSnrDb: audioNoiseSnrDbFieldSchema.optional(),
	babbleGain: audioBabbleGainFieldSchema.optional(),
	babbleVoices: audioBabbleVoicesFieldSchema.optional(),
	reverbMix: audioReverbMixFieldSchema.optional(),
	gapMs: audioGapMsFieldSchema.optional(),
});

export type IAudioSettings = output<typeof AudioSettingsSchema>;

export const PuzzlePieceScaleSchema = object({
	min: puzzlePieceScaleFieldSchema
		.optional()
		.default(puzzlePieceScaleMinDefault),
	max: puzzlePieceScaleFieldSchema
		.optional()
		.default(puzzlePieceScaleMaxDefault),
}).refine((v) => v.min <= v.max, {
	message: "puzzle piece scale min must be <= max",
});

/**
 * Per-render tunables for the puzzle captcha. Every field is optional so
 * operators can override a subset from the portal without having to
 * restate the defaults. The provider merges these on top of the asset
 * package's `DEFAULT_RENDER_SETTINGS` before calling the renderer.
 */
export const PuzzleSettingsSchema = object({
	decoyCount: puzzleDecoyCountFieldSchema.optional(),
	decoyEdgeDarkness: puzzleDecoyEdgeDarknessFieldSchema.optional(),
	decoyBodyBrightness: puzzleDecoyBodyBrightnessFieldSchema.optional(),
	decoyHoleDarken: puzzleDecoyHoleDarkenFieldSchema.optional(),
	holeDarken: puzzleHoleDarkenFieldSchema.optional(),
	lookalikeDecoys: puzzleLookalikeDecoysFieldSchema.optional(),
	pieceScale: PuzzlePieceScaleSchema.optional(),
});

export type IPuzzleSettings = output<typeof PuzzleSettingsSchema>;

// Every icon on a frame is a distinct glyph, so this caps targets + decoys.
// Must match `GLYPH_KINDS.length` in @prosopo/icon-order-assets.
export const ICON_ORDER_GLYPH_VOCABULARY = 10;

export const iconOrderTargetCountFieldSchema = number().int().min(2).max(6);
export const iconOrderDecoyCountFieldSchema = number()
	.int()
	.min(0)
	.max(ICON_ORDER_GLYPH_VOCABULARY - 2);
export const iconOrderStrokeWidthFieldSchema = number().min(1).max(10);
export const iconOrderIconOpacityFieldSchema = number().min(0.1).max(1);
export const iconOrderHaloOpacityFieldSchema = number().min(0).max(1);
export const iconOrderBackgroundClutterFieldSchema = number()
	.int()
	.min(0)
	.max(40);
// The end-to-end tests click without reading the imagery, which needs a
// tolerance at which any click on the 300x200 frame is a hit: the smallest
// icon is 32.3px and the furthest click ~336px away, so above ~10.4. Keep the
// ceiling near that; past it the hit test checks nothing.
export const iconOrderToleranceFieldSchema = number().min(0.1).max(12);

/**
 * Partial overrides of the icon-order render settings. The refine rejects a
 * targets + decoys total the glyph vocabulary cannot supply, which would
 * otherwise only surface as a 500 on every challenge request.
 */
export const IconOrderSettingsSchema = object({
	targetCount: iconOrderTargetCountFieldSchema.optional(),
	decoyCount: iconOrderDecoyCountFieldSchema.optional(),
	strokeWidth: iconOrderStrokeWidthFieldSchema.optional(),
	iconOpacity: iconOrderIconOpacityFieldSchema.optional(),
	haloOpacity: iconOrderHaloOpacityFieldSchema.optional(),
	backgroundClutter: iconOrderBackgroundClutterFieldSchema.optional(),
}).refine(
	(v) =>
		(v.targetCount ?? iconOrderTargetCountDefault) +
			(v.decoyCount ?? iconOrderDecoyCountDefault) <=
		ICON_ORDER_GLYPH_VOCABULARY,
	{
		message: `icon-order targetCount + decoyCount must be <= ${ICON_ORDER_GLYPH_VOCABULARY}, the number of distinct glyphs available`,
	},
);

export type IIconOrderSettings = output<typeof IconOrderSettingsSchema>;

// IP Validation Rules
export enum IPValidationAction {
	Allow = "allow",
	Reject = "reject",
	Flag = "flag",
}

export type IPValidateCondition = {
	met: boolean;
	action: IPValidationAction;
	message: string;
};

export const IPValidationActionSchema = z.nativeEnum(IPValidationAction);

// IP Validation defaults
export const countryChangeActionDefault = IPValidationAction.Allow;
export const cityChangeActionDefault = IPValidationAction.Allow;
export const ispChangeActionDefault = IPValidationAction.Allow;
export const distanceThresholdKmDefault = 1000;
// Reputation score (0..1) at or above which the IP validation rules treat a
// changed address as abusive.
export const ipValidationReputationScoreThresholdDefault = 0.26;
export const distanceExceedActionDefault = IPValidationAction.Reject;
export const abuseScoreThresholdExceedActionDefault = IPValidationAction.Reject;
export const requireAllConditionsDefault = false;

const IPValidationSchema = object({
	actions: object({
		countryChangeAction: IPValidationActionSchema.optional(),
		cityChangeAction: IPValidationActionSchema.optional(),
		ispChangeAction: IPValidationActionSchema.optional(),
		distanceExceedAction: IPValidationActionSchema.optional(),
		abuseScoreExceedAction: IPValidationActionSchema.optional(),
	})
		.partial() // all optional, so you can just override what you need
		.default({}),

	distanceThresholdKm: number().positive().optional(),
	/** @deprecated No longer read for decisions; see `reputationScoreThreshold`. */
	abuseScoreThreshold: number().positive().optional(),
	reputationScoreThreshold: number().min(0).max(1).optional(),
	requireAllConditions: boolean().optional(),
});

export const IPValidationRulesSchema = object({
	enabled: boolean().optional().default(false),
	actions: object({
		countryChangeAction: IPValidationActionSchema.optional().default(
			countryChangeActionDefault,
		),
		cityChangeAction: IPValidationActionSchema.optional().default(
			cityChangeActionDefault,
		),
		ispChangeAction: IPValidationActionSchema.optional().default(
			ispChangeActionDefault,
		),
		distanceExceedAction: IPValidationActionSchema.optional().default(
			distanceExceedActionDefault,
		),
		abuseScoreExceedAction: IPValidationActionSchema.optional().default(
			abuseScoreThresholdExceedActionDefault,
		),
	}).default({}),
	distanceThresholdKm: number()
		.positive()
		.optional()
		.default(distanceThresholdKmDefault),
	/** @deprecated No longer read for decisions; see `reputationScoreThreshold`. */
	abuseScoreThreshold: number().positive().optional(),
	// Compared with the changed address's reputation score. An address
	// without a score never meets it.
	reputationScoreThreshold: number()
		.min(0)
		.max(1)
		.optional()
		.default(ipValidationReputationScoreThresholdDefault),
	requireAllConditions: z
		.boolean()
		.optional()
		.default(requireAllConditionsDefault),
	// overrides are now lightweight, not recursive
	countryOverrides: z.record(string(), IPValidationSchema).optional(),
	forceConsistentIp: boolean().optional().default(false),
});

/**
 * The device families a context-aware baseline is held per.
 *
 * Coarse on purpose. A site's `<head>` differs most between a phone-width
 * responsive render, a tablet render and a desktop render; finer splits
 * (vendor, OS version) fracture the sample without changing the DOM.
 */
export enum DeviceType {
	Desktop = "desktop",
	Mobile = "mobile",
	Tablet = "tablet",
}

/**
 * Context type — the bucket a session's head hash is averaged into, and the
 * key a context-aware entropy record is stored under.
 *
 * The device family crossed with whether the page is running inside a
 * webview. Both dimensions move the DOM independently: a phone renders
 * different markup from a desktop, and an in-app webview injects and
 * suppresses different things again from the same device's real browser.
 *
 */
export enum ContextType {
	Desktop = "desktop",
	DesktopWebview = "desktop-webview",
	Mobile = "mobile",
	MobileWebview = "mobile-webview",
	Tablet = "tablet",
	TabletWebview = "tablet-webview",
}

// Zod schema for context type
export const ContextTypeSchema = z.nativeEnum(ContextType);

/** Every device-type context, in a stable order. */
export const deviceContextTypes = [
	ContextType.Desktop,
	ContextType.DesktopWebview,
	ContextType.Mobile,
	ContextType.MobileWebview,
	ContextType.Tablet,
	ContextType.TabletWebview,
] as const;

const contextTypeByDevice: Record<
	DeviceType,
	{ browser: ContextType; webview: ContextType }
> = {
	[DeviceType.Desktop]: {
		browser: ContextType.Desktop,
		webview: ContextType.DesktopWebview,
	},
	[DeviceType.Mobile]: {
		browser: ContextType.Mobile,
		webview: ContextType.MobileWebview,
	},
	[DeviceType.Tablet]: {
		browser: ContextType.Tablet,
		webview: ContextType.TabletWebview,
	},
};

/** The context a (device family, webview) pair belongs to. */
export const contextTypeFor = (
	deviceType: DeviceType,
	webView: boolean,
): ContextType =>
	webView
		? contextTypeByDevice[deviceType].webview
		: contextTypeByDevice[deviceType].browser;

// Tablets are tested before phones because both tablet shapes collide with
// the phone patterns: an iPad's UA carries a `Mobile/<build>` token, and an
// Android tablet is exactly "Android without Mobile", which the bare
// "Android" phone signal would otherwise claim.
//
// Known gap: an iPadOS 13+ Safari in its default desktop mode identifies as a
// Mac, with no iPad token at all, and lands in Desktop. Nothing in a UA
// distinguishes it from a real Mac, so it is left there deliberately — both
// the decision machine and the sweep make the same call, which is what
// matters for the lookup to line up.
const TABLET_PATTERN =
	/\b(iPad|Tablet|PlayBook|Silk)\b|Android(?!.*\bMobile\b)/i;
const MOBILE_PATTERN =
	/\b(Mobi|Mobile|iPhone|iPod|Windows Phone|IEMobile|BlackBerry|BB10|Opera Mini)\b/i;

/**
 * Classify a raw user-agent string into a device family.
 *
 * Deliberately hand-rolled rather than delegating to ua-parser-js: this
 * module is imported by the browser widget bundles, and the entropy sweep on
 * the server has to bucket sessions *identically* or it writes baselines the
 * decision machine will never look up. One shared function with no runtime
 * dependency is what keeps the two sides in lockstep.
 *
 * An absent or unrecognised UA is Desktop — the largest population, and the
 * conservative landing spot for a bucket we can't identify.
 *
 * Note this reads a claimed UA. A spoofed one buckets the session by the
 * claim, which is fine here: the head hash is compared against the baseline
 * for whatever the client says it is, so a desktop harness claiming to be a
 * phone is measured against real phones and stands out rather than blending
 * into desktop traffic.
 */
export const deviceTypeFromUserAgent = (userAgent?: string): DeviceType => {
	if (!userAgent) return DeviceType.Desktop;
	if (TABLET_PATTERN.test(userAgent)) return DeviceType.Tablet;
	if (MOBILE_PATTERN.test(userAgent)) return DeviceType.Mobile;
	return DeviceType.Desktop;
};

/** The context a session belongs to, from its UA and webview flag. */
export const contextTypeFromSession = (
	userAgent: string | undefined,
	webView: boolean,
): ContextType => contextTypeFor(deviceTypeFromUserAgent(userAgent), webView);

// Spam filter rules
export const maxLocalPartDotsDefault = 2;

const MAX_REGEX_PATTERN_LENGTH = 256;
const MAX_CUSTOM_REGEX_PATTERNS = 50;

// Patterns that enable catastrophic backtracking or uncontrolled execution
const DANGEROUS_REGEX_TOKENS = /(\(\?[<!=])|(\(\?P[<])|(\(\?\{)|(\{[\d,]{4,})/;

// Custom email patterns run on V8's linear-time engine, which has no
// backreferences and only small bounded repeats.
const BACKREFERENCE_TOKEN = /\\([1-9]|k<)/;
const MAX_LINEAR_REPEAT_COUNT = 16;
const REPEAT_COUNTS = /\{(\d+)(?:,(\d*))?\}/g;

const LINEAR_REGEX_FLAG = "l";

/**
 * The linear-time engine cannot match case-insensitively, and email rules are
 * matched against a lower-cased address, so lower-casing the pattern's own
 * characters gives the same result as the `i` flag would. Escaped characters
 * keep their case because it changes their meaning (`\D` is not `\d`).
 */
export const foldRegexPatternCase = (raw: string): string => {
	let folded = "";
	for (let i = 0; i < raw.length; i += 1) {
		const char = raw[i] ?? "";
		if (char === "\\" && i + 1 < raw.length) {
			folded += `\\${raw[i + 1] ?? ""}`;
			i += 1;
			continue;
		}
		folded += char.toLowerCase();
	}
	return folded;
};

export const isLinearRegexSupported = (): boolean => {
	try {
		new RegExp("", LINEAR_REGEX_FLAG);
		return true;
	} catch {
		return false;
	}
};

/**
 * Compiles a customer email pattern on the linear-time engine, so no input can
 * make it backtrack. Returns null when the pattern cannot run there.
 */
export const compileLinearEmailPattern = (raw: string): RegExp | null => {
	try {
		// The `l` flag runs the pattern on the linear-time engine, which cannot backtrack.
		// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp
		return new RegExp(foldRegexPatternCase(raw), LINEAR_REGEX_FLAG);
	} catch {
		return null;
	}
};

const hasLargeRepeatCount = (raw: string): boolean =>
	[...raw.matchAll(REPEAT_COUNTS)].some(
		([, min, max]) =>
			Number(min) > MAX_LINEAR_REPEAT_COUNT ||
			Number(max || 0) > MAX_LINEAR_REPEAT_COUNT,
	);

const safeRegexPattern = string()
	.max(MAX_REGEX_PATTERN_LENGTH)
	.refine(
		(raw) => {
			try {
				new RegExp(raw, "i");
				return true;
			} catch {
				return false;
			}
		},
		{ message: "Invalid regular expression syntax" },
	)
	.refine((raw) => !DANGEROUS_REGEX_TOKENS.test(raw), {
		message:
			"Pattern uses disallowed features (lookahead, lookbehind, or large quantifiers)",
	})
	.refine(
		(raw) => !BACKREFERENCE_TOKEN.test(raw) && !hasLargeRepeatCount(raw),
		{
			message: `Pattern uses disallowed features (backreferences, or repeat counts above ${MAX_LINEAR_REPEAT_COUNT})`,
		},
	)
	.refine(
		(raw) =>
			!isLinearRegexSupported() || compileLinearEmailPattern(raw) !== null,
		{ message: "Pattern is too complex to match safely" },
	);

export const EmailSpamRulesSchema = object({
	enabled: boolean().optional().default(false),
	maxLocalPartDots: number().int().min(0).optional(),
	normaliseGmail: boolean().optional().default(false),
	useDefaultPatterns: boolean().optional().default(false),
	customRegexBlocklist: array(safeRegexPattern)
		.max(MAX_CUSTOM_REGEX_PATTERNS)
		.optional()
		.default([]),
	// Maximum number of previously server-checked captchas that may carry the
	// same normalised email (dots collapsed for gmail, `+tag` stripped
	// everywhere) before further submissions from that address are rejected.
	// Requires `storeMetadata` to be on so the normalised email is persisted
	// alongside each verified commitment. Undefined disables the check.
	maxEmailSubmissionCount: number().int().min(1).optional(),
});

export const SpamFilterRulesSchema = object({
	enabled: boolean().optional().default(false),
	emailRules: EmailSpamRulesSchema.optional(),
});

// Reputation score (0..1) at or above which the `abuser` category applies.
// An address without a score never meets it.
export const trafficFilterReputationScoreThresholdDefault = 0.98;

// Entries match case-insensitively against `datacenterName`, `providerName`
// or `asnOrganization`. Upstream populates `datacenter.datacenter` only for
// curated named ranges, so the providerName / asnOrganization fallback is
// needed to reach generic CDN and cloud-provider IPs.
const MAX_NAME_LIST_ENTRIES = 50;
const MAX_NAME_LIST_ENTRY_LENGTH = 128;

const nameListSchema = array(string().min(1).max(MAX_NAME_LIST_ENTRY_LENGTH))
	.max(MAX_NAME_LIST_ENTRIES)
	.optional();

export enum TrafficFilterAction {
	Block = "block",
	Challenge = "challenge",
	// No decision: the IP is treated as if its category had no policy, so the
	// site's own settings decide the captcha. The least harsh action — any other
	// exception that matches wins over it — which lets a policy act only on part
	// of a category ("challenge proxies outside the market, leave the rest").
	Pass = "pass",
}

export const TrafficFilterActionSchema = z.nativeEnum(TrafficFilterAction);

// Per-category policy. When `action === "challenge"`, the optional captcha
// fields override the site-wide `ClientSettingsSchema` defaults for that
// request (same override semantics as `AccessPolicy`). Field validators
// are reused verbatim from the site-wide settings so bounds stay in sync.
const TrafficCategoryActionSchema = object({
	action: TrafficFilterActionSchema,
	captchaType: SelectableCaptchaTypeSpec.optional(),
	powDifficulty: powDifficultyFieldSchema.optional(),
	solvedImagesCount: imageMaxRoundsFieldSchema.optional(),
	puzzleTolerance: trafficFilterPuzzleToleranceSchema.optional(),
	// Tarpit padding for this category — see padBytesFieldSchema. Pairs with a
	// high `powDifficulty` to make a challenge expensive in both bandwidth and
	// CPU for traffic (e.g. `proxy`) an operator would otherwise hard-block.
	padBytes: padBytesFieldSchema.optional(),
	// Per-category overrides for puzzle rendering. Individual fields on
	// the nested object are themselves optional, so a category can
	// override, say, just `decoyCount` without restating the rest.
	puzzle: PuzzleSettingsSchema.optional(),
	audio: AudioSettingsSchema.optional(),
	iconOrderTolerance: iconOrderToleranceFieldSchema.optional(),
	iconOrder: IconOrderSettingsSchema.optional(),
});

const MAX_TRAFFIC_CATEGORY_EXCEPTIONS = 20;
const MAX_COUNTRY_CODES = 250;

// ISO 3166-1 alpha-2, so the UK is "GB".
const countryCodesSchema = array(
	string()
		.trim()
		.length(2)
		.transform((code) => code.toUpperCase()),
).max(MAX_COUNTRY_CODES);

// Replaces the category's action (and captcha overrides) for IPs meeting
// every condition set on it. `inMarket` tests the IP's country against the
// filter's `marketCountries`: true matches inside the market, false outside
// it, and neither matches while the market is unknown. `minReputationScore`
// compares against the IP's reputation score, inclusive; an IP without a
// score never matches it. `minAbuserScore` is deprecated and only read when an
// exception carries it without `minReputationScore`.
// `mobile` tests the IP's `isMobile`: `mobile: false` keeps
// a block off carrier networks, whose shared addresses carry real phones
// alongside the rented SIMs that put them on proxy lists.
export const TrafficCategoryExceptionSchema =
	TrafficCategoryActionSchema.extend({
		countries: countryCodesSchema.min(1).optional(),
		inMarket: boolean().optional(),
		/** @deprecated See `minReputationScore`. */
		minAbuserScore: number().min(0).max(1).optional(),
		minReputationScore: number().min(0).max(1).optional(),
		mobile: boolean().optional(),
		isp: boolean().optional(),
	}).refine(
		(exception) =>
			exception.countries !== undefined ||
			exception.inMarket !== undefined ||
			exception.minAbuserScore !== undefined ||
			exception.minReputationScore !== undefined ||
			exception.mobile !== undefined ||
			exception.isp !== undefined,
		{
			message:
				"An exception needs countries, inMarket, minReputationScore, mobile or isp",
		},
	);

export type ITrafficCategoryException = output<
	typeof TrafficCategoryExceptionSchema
>;

// When several `exceptions` match an IP the harshest wins (a block beats any
// challenge, then by captcha severity); an IP matching none gets the
// category's own action.
// `nameAllowlist` takes a matching IP out of the category, so evaluation
// moves on to the IP's next flag. `nameDenylist` keeps a matching IP in the
// category even where the category's own qualifier (the ISP heuristic for
// datacenter, the score threshold for abuser, the DNS-resolver skip for
// crawler) or an allowlist entry would let it out. iCloud Private Relay is
// allowlisted in every category except Tor without being configured.
export const TrafficCategoryPolicySchema = TrafficCategoryActionSchema.extend({
	exceptions: array(TrafficCategoryExceptionSchema)
		.max(MAX_TRAFFIC_CATEGORY_EXCEPTIONS)
		.optional(),
	nameAllowlist: nameListSchema,
	nameDenylist: nameListSchema,
});

export type ITrafficCategoryPolicy = output<typeof TrafficCategoryPolicySchema>;

export const TrafficFilterSchema = object({
	vpn: TrafficCategoryPolicySchema.optional(),
	proxy: TrafficCategoryPolicySchema.optional(),
	tor: TrafficCategoryPolicySchema.optional(),
	abuser: TrafficCategoryPolicySchema.optional(),
	/** @deprecated No longer read for decisions; see `reputationScoreThreshold`. */
	abuserScoreThreshold: number().min(0).max(1).optional(),
	reputationScoreThreshold: number()
		.min(0)
		.max(1)
		.optional()
		.default(trafficFilterReputationScoreThresholdDefault),
	datacenter: TrafficCategoryPolicySchema.optional(),
	// Superseded by `datacenter.nameAllowlist` / `datacenter.nameDenylist`.
	// Still read, and merged into the datacenter lists, for sites saved before
	// the lists moved onto every category.
	datacenterNameAllowlist: nameListSchema,
	datacenterNameDenylist: nameListSchema,
	// When the catcher confirmed `dnsEvent.pathValid === true`, skip the
	// datacenter / VPN / proxy / Tor evaluation on the DNS peer + resolver
	// IPs. Default on: without this, users on public DoH resolvers or ISP
	// shared anycast resolvers (whose resolver IPs are necessarily
	// datacenter or high-abuser) trip the rule despite the visitor being
	// a real user on a real network.
	skipExtrasOnValidDnsPath: boolean().optional().default(true),
	mobile: TrafficCategoryPolicySchema.optional(),
	satellite: TrafficCategoryPolicySchema.optional(),
	crawler: TrafficCategoryPolicySchema.optional(),
	// The account's market, which the portal copies in when it pushes the site
	// to providers. Account-owned: values saved from the site settings form
	// are overwritten on the next push.
	marketCountries: countryCodesSchema.optional(),
});

export type IEmailSpamRules = output<typeof EmailSpamRulesSchema>;
export type ISpamFilterRules = output<typeof SpamFilterRulesSchema>;
export type ITrafficFilter = output<typeof TrafficFilterSchema>;

// Encoding used when serialising the honeypot question into the rendered
// hidden input. Humans don't see the field; bots that auto-fill text inputs
// receive an encoded string they can't trivially decode.
export enum EncodingType {
	morse = "morse",
	semaphore = "semaphore",
}

export const EncodingTypeSchema = z.nativeEnum(EncodingType);

export const honeypotEncodingTypeDefault = EncodingType.morse;

// What a site does when an individual detection rule matches. `shadow`
// records the match on the captcha record and changes nothing; `challenge`
// serves a captcha before the solve and does not deny after it.
export enum DetectionRuleAction {
	Off = "off",
	Shadow = "shadow",
	Challenge = "challenge",
	Deny = "deny",
}

export const detectionRuleActionDefault = DetectionRuleAction.Shadow;

// For rules a real browser can also trip, so they may challenge but never deny.
export const NonDenyingDetectionRuleActionSchema = z.enum([
	DetectionRuleAction.Off,
	DetectionRuleAction.Shadow,
	DetectionRuleAction.Challenge,
]);

export type NonDenyingDetectionRuleAction = output<
	typeof NonDenyingDetectionRuleActionSchema
>;

// Per-rule actions and parameters for the decision machines, keyed by rule.
// Only `protectChallengeReferer` is read here; the machines own the rest.
export const DetectionRuleActionsSchema = object({
	protectChallengeReferer: nativeEnum(DetectionRuleAction).optional(),
}).catchall(unknown());

export type DetectionRuleActions = output<typeof DetectionRuleActionsSchema>;

export const HoneypotSettingsSchema = object({
	enabled: boolean().optional().default(false),
	question: string().optional(),
	encodingType: EncodingTypeSchema.optional().default(
		honeypotEncodingTypeDefault,
	),
});

export type IHoneypotSettings = output<typeof HoneypotSettingsSchema>;

const captchaTimeoutFieldSchema = number().int().min(1000).max(600000);

/**
 * One captcha type's own `solutionTimeout` and `verifiedTimeout`, in ms.
 * Either may be left unset, and the type then keeps the site-wide value.
 */
export const CaptchaTypeTimeoutsSchema = object({
	solutionTimeout: captchaTimeoutFieldSchema.optional(),
	verifiedTimeout: captchaTimeoutFieldSchema.optional(),
});

export type ICaptchaTypeTimeouts = output<typeof CaptchaTypeTimeoutsSchema>;

export const CaptchaTimeoutsSchema = object({
	[CaptchaType.pow]: CaptchaTypeTimeoutsSchema.optional(),
	[CaptchaType.image]: CaptchaTypeTimeoutsSchema.optional(),
	[CaptchaType.puzzle]: CaptchaTypeTimeoutsSchema.optional(),
	[CaptchaType.iconOrder]: CaptchaTypeTimeoutsSchema.optional(),
	[CaptchaType.audio]: CaptchaTypeTimeoutsSchema.optional(),
});

export type ICaptchaTimeouts = output<typeof CaptchaTimeoutsSchema>;

export const ClientSettingsSchema = object({
	captchaType: SelectableCaptchaTypeSpec.optional().default(captchaTypeDefault),
	domains: array(string()).min(1),
	// Maximum ms between user submission and the dapp's /verify call.
	verifiedTimeout: number()
		.int()
		.min(1000)
		.max(600000)
		.optional()
		.default(DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT),
	// Maximum ms between challenge issuance and the user's submission to
	// /pow/solution or /puzzle/solution. Bounds how long the user has to
	// solve the challenge before the submission is rejected as stale.
	// Distinct from `verifiedTimeout` (which gates submission → /verify).
	solutionTimeout: number()
		.int()
		.min(1000)
		.max(600000)
		.optional()
		.default(DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT),
	// Per-type overrides of the two windows above.
	captchaTimeouts: CaptchaTimeoutsSchema.optional(),
	// The score ladder. Was a bare number meaning "above this, image captcha";
	// now an object carrying both rungs so the flow can put the middle band on
	// a puzzle. A legacy number is lifted into the puzzle rung on parse.
	frictionlessThreshold: FrictionlessThresholdSchema.optional().default(
		frictionlessThresholdDefault,
	),
	// Which challenge types the ladder may actually serve. Independent of the
	// rungs above: the rungs say where the score boundaries sit, this says
	// which outcomes are permitted at all.
	frictionlessTypes: FrictionlessTypesSchema.optional().default(
		frictionlessTypesDefault,
	),
	captchaTypeFeatureFlags: CaptchaTypeFeatureFlagsSchema.optional(),
	widgetFeatureFlags: WidgetFeatureFlagsSchema.optional(),
	appearance: SiteAppearanceSchema.optional(),
	powDifficulty: powDifficultyFieldSchema
		.optional()
		.default(powDifficultyDefault),
	imageThreshold: imageThresholdFieldSchema
		.optional()
		.default(imageThresholdDefault),
	imageMaxRounds: imageMaxRoundsFieldSchema
		.optional()
		.default(imageMaxRoundsDefault),
	// Floor on the same count. Every round-count source in the provider —
	// access-policy rules, traffic-filter categories, routing machines, the
	// staleness curve — is clamped into [imageMinRounds, imageMaxRounds], so
	// this pair is how a site overrides its rules rather than the other way
	// round. See `clampImageRounds`.
	imageMinRounds: imageMinRoundsFieldSchema
		.optional()
		.default(imageMinRoundsDefault),
	// Detector score at or above which the frictionless flow blocks the
	// request outright instead of issuing a challenge. Undefined disables.
	autoBanScoreThreshold: number().min(0).optional(),
	// How much of the IP's detector risk is added to the session's bot score
	// before the score ladder is applied. 0 leaves the score untouched.
	// Optional with no parse default, so code that builds a full settings
	// object does not have to know the field; the provider reads an absent
	// weight as `ipDetectorRiskWeightDefault`.
	ipDetectorRiskWeight: number().min(0).max(1).optional(),
	// Tolerance in pixels between the release point and the puzzle target
	// centre (Euclidean distance). Default 15 matches what real solvers
	// actually hit. The ceiling is deliberately larger than the puzzle
	// canvas diagonal (~360 px on a 300×200 canvas) so end-to-end tests
	// can raise it high enough that a scripted release anywhere on the
	// canvas passes. Real sites should never need more than a few tens.
	puzzleTolerance: puzzleToleranceFieldSchema
		.optional()
		.default(puzzleToleranceDefault),
	// Ceiling on automatic puzzle escalation, in difficulty-ladder levels —
	// the puzzle counterpart to `imageMaxRounds`. Set to 0 to pin the site to
	// its own `puzzle` / `puzzleTolerance` settings on every challenge; the
	// ladder otherwise replaces all of them whenever a session escalates.
	puzzleMaxDifficulty: puzzleMaxDifficultyFieldSchema
		.optional()
		.default(puzzleMaxDifficultyDefault),
	// Site-wide puzzle render settings. Fields not set here fall back to
	// the asset package's defaults. Traffic-filter category policies may
	// further override any of these on a per-request basis.
	puzzle: PuzzleSettingsSchema.optional(),
	audio: AudioSettingsSchema.optional(),
	// Offers audio as an accessibility alternative from the visual widgets;
	// the only route to it, since audio is not a selectable type. Off when
	// absent: the audio path is English-only, so a site has to opt in. Also
	// needs `captchaTypeFeatureFlags.audio`, which only Prosopo can set.
	audioAccessibilityEnabled: boolean().optional(),
	iconOrderTolerance: iconOrderToleranceFieldSchema
		.optional()
		.default(iconOrderToleranceDefault),
	iconOrder: IconOrderSettingsSchema.optional(),
	ipValidationRules: IPValidationRulesSchema.optional(),
	// The trailing `.optional()` that used to sit after `.default(false)` made
	// the default unreachable, so this parsed to `undefined` rather than
	// `false`. Both are falsy, so no consumer changed behaviour, but the
	// declared output type said `boolean` while the value was missing.
	disallowWebView: boolean().optional().default(false),
	spamEmailDomainCheckEnabled: boolean().optional(),
	spamFilter: SpamFilterRulesSchema.optional(),
	trafficFilter: TrafficFilterSchema.optional(),
	// Per-rule actions; a rule missing here uses `detectionRuleActionDefault`.
	detectionRuleActions: DetectionRuleActionsSchema.optional(),
	// When true, the provider persists the metadata (`email`, ...) that
	// dapp servers attach to `/verify` requests on the captcha record.
	// Off by default — opt in to enable downstream analysis (e.g. judging
	// whether the submitted emails are mostly spam).
	storeMetadata: boolean().optional(),
	// Query parameters whose values are emptied from page URLs before they
	// are stored.
	redactedUrlParameters: array(string().min(1).max(256)).max(500).optional(),
	// What siteverify answers when the provider does not reply in time, and
	// how long it waits. Unset fields use `siteverifyPolicyDefault`.
	siteverify: SiteverifySettingsSchema.optional(),
	// Prosopo-only. Every submit and verify for the key reports a pass; the
	// real verdict is still recorded.
	alwaysPass: boolean().optional(),
	honeypot: HoneypotSettingsSchema.optional(),
	// Web Bot Auth (RFC 9421) verified-agent pass-through. When true, a
	// request that carries a valid Ed25519 signature and matches no
	// operator-authored Block/Restrict rule on its Signature-Agent URL
	// gets an `authenticated` session — no captcha, no interaction. When
	// false (default), verified agents are still identified on the userScope
	// so per-agent access rules can act on them, but they follow the normal
	// challenge flow like everyone else. Opt-in because the whole
	// authenticated flow issues bearer tokens that skip the puzzle-solve
	// cost, and the site operator should make that trust decision
	// explicitly rather than get it as a default.
	allowAgents: boolean().optional(),
	assetOrigin: string().url().optional(),
	// The widget mode the site renders, visible or invisible.
	mode: nativeEnum(ModeEnum).optional(),
	// Learned about the site by the job runner, for its decision machines.
	siteProfile: record(string(), unknown()).optional(),
	clientUrl: string()
		.regex(/^\/(?!\/)/, "clientUrl must be a root-relative path")
		.optional(),
	// Image dataset this site key is served instead of the provider default,
	// which an empty string also selects. A provider that does not hold the
	// dataset falls back to its default.
	datasetId: string()
		.regex(
			/^(0x[0-9a-fA-F]{64})?$/,
			"datasetId must be a 32-byte hex hash or empty",
		)
		.optional(),
}).refine((v) => v.imageMinRounds <= v.imageMaxRounds, {
	message: "imageMinRounds must be <= imageMaxRounds",
	path: ["imageMinRounds"],
});

export type IUserSettings = output<typeof ClientSettingsSchema>;

// The market is account-owned, so whatever the site's own copy says is
// replaced on the way to a provider, and dropped once the account has none.
export const withMarketCountries = (
	settings: IUserSettings,
	marketCountries: ReadonlyArray<string> | undefined,
): IUserSettings => {
	if (!settings.trafficFilter) return settings;
	const { marketCountries: _siteCopy, ...trafficFilter } =
		settings.trafficFilter;
	return {
		...settings,
		trafficFilter:
			marketCountries && marketCountries.length > 0
				? { ...trafficFilter, marketCountries: [...marketCountries] }
				: trafficFilter,
	};
};

export type CaptchaTimeoutSettings = Partial<
	Pick<IUserSettings, "solutionTimeout" | "verifiedTimeout" | "captchaTimeouts">
>;

/**
 * How long a user has from issuance to submit a `captchaType` challenge. A
 * record that pre-dates `solutionTimeout` falls back to `verifiedTimeout`,
 * which historically covered both windows. Mongoose defaults don't fire on
 * reads, so either site-wide value can be undefined at runtime.
 */
export const resolveSolutionTimeout = (
	settings: CaptchaTimeoutSettings,
	captchaType: ChallengeCaptchaType,
): number | undefined =>
	settings.captchaTimeouts?.[captchaType]?.solutionTimeout ??
	settings.solutionTimeout ??
	settings.verifiedTimeout;

/** How long a submitted `captchaType` solution stays verifiable by the site's server. */
export const resolveVerifiedTimeout = (
	settings: CaptchaTimeoutSettings,
	captchaType: ChallengeCaptchaType,
): number | undefined =>
	settings.captchaTimeouts?.[captchaType]?.verifiedTimeout ??
	settings.verifiedTimeout;

/**
 * The subset of a client record's settings that bounds how many image rounds
 * a challenge may carry. Accepts a whole `IUserSettings` — every call site
 * has one — but is stated narrowly so tests and rule code can pass a literal.
 */
export interface ImageRoundsBounds {
	imageMinRounds?: number;
	imageMaxRounds?: number;
}

export interface ResolvedImageRounds {
	min: number;
	max: number;
}

/**
 * Resolve a client record's image-round bounds, filling in defaults for
 * records written before either field existed.
 *
 * The `min <= max` invariant is enforced by `ClientSettingsSchema`, but only
 * on write: a record stored before `imageMinRounds` existed can end up with a
 * min above its max the moment an operator lowers the max. The cap wins in
 * that case — a site that asked for at most N rounds never gets more.
 */
export const resolveImageRoundsBounds = (
	bounds: ImageRoundsBounds,
): ResolvedImageRounds => {
	const max = bounds.imageMaxRounds ?? imageMaxRoundsDefault;
	return {
		min: Math.min(bounds.imageMinRounds ?? imageMinRoundsDefault, max),
		max,
	};
};

/**
 * Clamp a requested image-round count into the site's configured bounds.
 *
 * This is the single place the site settings win over every other source of a
 * round count — access-policy rules, traffic-filter categories, routing
 * machines, and the provider's own heuristics all pass through it.
 */
export const clampImageRounds = (
	requested: number,
	bounds: ImageRoundsBounds,
): number => {
	const { min, max } = resolveImageRoundsBounds(bounds);
	// A non-finite request is a bug upstream, not a signal about the user.
	// Fall back to the floor rather than propagating NaN into the session
	// record or handing a real user the maximum.
	if (!Number.isFinite(requested)) return min;
	return Math.min(Math.max(Math.round(requested), min), max);
};
export type IIPValidationRules = output<typeof IPValidationRulesSchema>;
export type IIPValidation = output<typeof IPValidationSchema>;
