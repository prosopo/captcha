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

import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { generateBackground } from "../../src/background.js";
import {
	DEFAULT_RENDER_SETTINGS,
	renderPuzzleToRgba,
} from "../../src/browser.js";
import { cutNotch, pieceRimGeometry } from "../../src/compose.js";
import {
	VISION_TYPES,
	bestPairContrast,
	contrastRatio,
	relativeLuminance,
	simulateVision,
	worstCaseContrast,
} from "../../src/contrast.js";
import {
	DECOY_CLEARANCE,
	DECOY_PLACEMENT_ATTEMPTS,
	type DecoyLayout,
	paintDecoyPiece,
	paintDecoys,
} from "../../src/decoys.js";
import { PUZZLE_RENDERER_VERSION } from "../../src/draw.js";
import { coverageFromDistance, createNotchShape } from "../../src/notch.js";
import { type Rgb, drawPalette, hslToRgb } from "../../src/palette.js";
import { pieceMask, placePiece } from "../../src/placement.js";
import {
	type BoardEffect,
	EVEN_RECESS_STYLE,
	applyEffects,
	drawRegrainSeed,
	recessShadow,
	regrain,
	samplePresentation,
	towardsGrey,
} from "../../src/presentation.js";
import { type Prng, createPrng } from "../../src/prng.js";
import type {
	NotchPlacement,
	PuzzleGeometry,
	PuzzleRenderSettings,
	PuzzleRendererVersion,
	RgbaImage,
} from "../../src/types.js";

// Math.pow and the pixels built on it are V8 behaviour, and production runs Node 24.
if (!process.version.startsWith("v24.")) {
	throw new Error(
		`generate.ts must run on Node 24 (the production runtime), not ${process.version}`,
	);
}

// Floats travel as the hex of their IEEE-754 bits, big-endian, so the Rust side
// compares bit patterns rather than trusting a decimal round trip.
const bits = (value: number): string => {
	const view = new DataView(new ArrayBuffer(8));
	view.setFloat64(0, value);
	return Buffer.from(view.buffer).toString("hex");
};

const sha256 = (data: Uint8Array): string =>
	createHash("sha256").update(data).digest("hex");

const imageDigest = (image: RgbaImage): ImageDigest => ({
	width: image.width,
	height: image.height,
	sha256: sha256(image.data),
});

const errorMessage = (fn: () => unknown): string => {
	try {
		fn();
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
	throw new Error("expected an error");
};

const seedAt = (i: number): Buffer => {
	const seed = Buffer.alloc(16);
	seed.writeUInt32LE((i * 2_654_435_761) >>> 0, 0);
	seed.writeUInt32LE((i * 40_503 + 7) >>> 0, 4);
	seed.writeUInt32LE((i ^ 0x9e37_79b9) >>> 0, 8);
	seed.writeUInt32LE((i * 97 + 13) >>> 0, 12);
	return seed;
};

const hex = (seed: Buffer): string => seed.toString("hex");

const rgbBits = (colour: Rgb): [string, string, string] => [
	bits(colour.r),
	bits(colour.g),
	bits(colour.b),
];

interface ImageDigest {
	width: number;
	height: number;
	sha256: string;
}

interface MathVectors {
	exp: [string, string][];
	pow: [string, string, string][];
	hypot: [string, string, string][];
	round: [string, string][];
}

interface PrngVector {
	seed: string;
	uint32: number[];
	next: string[];
	int: { min: number; max: number; value: number }[];
	range: { min: number; max: number; value: string }[];
	pick: { length: number; index: number }[];
}

interface HslVector {
	h: number;
	s: number;
	l: number;
	rgb: [string, string, string];
}

interface ContrastVector {
	a: [number, number, number];
	b: [number, number, number];
	luminanceA: string;
	contrast: string;
	worstCase: string;
	simulatedA: [string, string, string][];
}

interface BestPairVector {
	colours: [string, string, string][];
	best: string;
}

interface PaletteVector {
	seed: string;
	count: number;
	colours: [string, string, string][];
	nextAfter: string;
}

interface ShapeVector {
	seed: string;
	size: number;
	gridSha256: string;
	samples: { x: number; y: number; d: string }[];
	nextAfter: string;
}

interface BackgroundVector {
	seed: string;
	width: number;
	height: number;
	image: ImageDigest;
	nextAfter: string;
}

interface DecoyVector {
	backgroundSeed: string;
	decoySeed: string;
	width: number;
	height: number;
	targetCount: number;
	notchSize: number;
	notch: NotchPlacement;
	edgeDarkness: number;
	bodyBrightness: number;
	holeDarken: number;
	image: ImageDigest;
	nextAfter: string;
}

interface DecoyPieceVector {
	backgroundSeed: string;
	decoySeed: string;
	size: number;
	cx: number;
	cy: number;
	edgeDarkness: number;
	bodyBrightness: number;
	holeDarken: number;
	image: ImageDigest;
}

interface CutVector {
	seed: string;
	width: number;
	height: number;
	size: number;
	placement: NotchPlacement;
	holeDarken: number;
	background: ImageDigest;
	piece: ImageDigest;
	nextAfter: string;
}

interface RenderVector {
	backgroundSeed: string;
	renderSeed: string;
	geometry: PuzzleGeometry;
	settings: PuzzleRenderSettings;
	placement: NotchPlacement;
	background: ImageDigest;
	piece: ImageDigest;
	pieceSize: number;
}

interface Vectors {
	math: MathVectors;
	prng: PrngVector[];
	prngErrors: { seedLength: number; message: string }[];
	pickEmptyError: string;
	hslToRgb: HslVector[];
	contrast: ContrastVector[];
	bestPair: BestPairVector[];
	coverage: [string, string][];
	rimGeometry: { size: number; plateau: string; width: string }[];
	palettes: PaletteVector[];
	shapes: ShapeVector[];
	backgrounds: BackgroundVector[];
	decoys: DecoyVector[];
	decoyPieces: DecoyPieceVector[];
	cuts: CutVector[];
	renders: RenderVector[];
	trig: TrigVectors;
	presentations: PresentationVector[];
	recessShadows: { inputs: string[]; value: string }[];
	towardsGrey: { inputs: string[]; value: [string, string, string] }[];
	fixedEffects: FixedEffectVector[];
	sampledEffects: SampledEffectVector[];
	regrains: RegrainVector[];
	regrainSeeds: { seed: string; regrainSeed: string; nextAfter: string }[];
	styledDecoys: StyledDecoyVector[];
	styledDecoyPieces: StyledDecoyPieceVector[];
	styledCuts: StyledCutVector[];
	rendererVersion: number;
	defaultSettings: PuzzleRenderSettings;
	rendersV2: RenderV2Vector[];
	placements: PlacementVector[];
}

interface TrigVectors {
	sin: [string, string][];
	cos: [string, string][];
	tan: [string, string][];
	atan2: [string, string, string][];
}

interface PresentationVector {
	seed: string;
	width: number;
	height: number;
	recess: [string, string, string];
	kinds: string[];
	numbersSha256: string;
	pieceOffset: [string, string];
	nextAfter: string;
}

/** An effect as JSON, with every number as its bits so nothing is lost. */
interface FixedEffectVector {
	name: string;
	effect: BoardEffect;
	image: { size: number; inset: number };
	offset: [number, number];
	result: ImageDigest;
}

interface SampledEffectVector {
	presentationSeed: string;
	backgroundSeed: string;
	board: ImageDigest;
	piece: ImageDigest;
}

interface RegrainVector {
	imageSeed: string;
	width: number;
	height: number;
	seed: string;
	result: ImageDigest;
}

interface StyleCase {
	lightAngle: number;
	lightBias: number;
	desaturate: number;
}

interface StyledDecoyVector {
	backgroundSeed: string;
	decoySeed: string;
	targetCount: number;
	notchSize: number;
	notch: NotchPlacement;
	edgeDarkness: number;
	bodyBrightness: number;
	holeDarken: number;
	sharedShape: boolean;
	style: StyleCase | null;
	layout: DecoyLayout | null;
	start: { cx: number; cy: number } | null;
	image: ImageDigest;
	nextAfter: string;
}

interface StyledDecoyPieceVector {
	backgroundSeed: string;
	shapeSeed: string;
	size: number;
	cx: number;
	cy: number;
	edgeDarkness: number;
	bodyBrightness: number;
	holeDarken: number;
	style: StyleCase;
	image: ImageDigest;
}

interface StyledCutVector {
	seed: string;
	width: number;
	height: number;
	size: number;
	placement: NotchPlacement;
	holeDarken: number;
	style: StyleCase;
	background: ImageDigest;
	piece: ImageDigest;
	nextAfter: string;
}

interface RenderV2Vector {
	backgroundSeed: string;
	renderSeed: string;
	geometry: PuzzleGeometry;
	settings: PuzzleRenderSettings;
	placement: NotchPlacement;
	rendererVersion: PuzzleRendererVersion;
	background: ImageDigest;
	piece: ImageDigest;
	pieceSize: number;
	starts: { x: number; y: number; board: ImageDigest }[];
	mask: string;
	/** The piece's start handed to the renderer, which versions 3 and 4 draw a decoy at or beside. */
	start: { x: number; y: number } | null;
}

interface PlacementVector {
	boardSeed: string;
	boardWidth: number;
	boardHeight: number;
	pieceSeed: string;
	pieceWidth: number;
	pieceHeight: number;
	centreX: number;
	centreY: number;
	board: ImageDigest;
	mask: string;
}

const mathPrng: Prng = createPrng(seedAt(424_242));

const mathVectors = (): MathVectors => {
	const exp: [string, string][] = [];
	for (let i = 0; i < 250; i++) {
		const dx = mathPrng.range(-400, 400);
		const dy = mathPrng.range(-300, 300);
		const sigma = mathPrng.range(5, 140);
		const x = -(dx * dx + dy * dy) / (2 * sigma * sigma);
		exp.push([bits(x), bits(Math.exp(x))]);
	}
	for (const x of [0, -0.5, -1, -700, -745.2, 1, 709.7]) {
		exp.push([bits(x), bits(Math.exp(x))]);
	}
	const pow: [string, string, string][] = [];
	for (const y of [2.4, 1 / 2.4, 1 / 2.2, 2]) {
		for (let i = 0; i < 40; i++) {
			const x = i < 3 ? ([0, 1, 0.5][i] ?? 0) : mathPrng.next();
			pow.push([bits(x), bits(y), bits(x ** y)]);
		}
		for (let channel = 0; channel <= 255; channel += 15) {
			const x = (channel / 255 + 0.055) / 1.055;
			pow.push([bits(x), bits(y), bits(x ** y)]);
		}
	}
	// Squares where glibc's pow and x * x round differently (V8 13.6 returns x * x), and the
	// cases where JS's pow is NaN but C's is 1.
	const edges: [number, number][] = [
		[7218.360900878906, 2],
		[-423156.73828125, 2],
		[14322.280883789063, 2],
		[1471.7578887939453, 2],
		[-127366.78123474121, 2],
		[1, Number.NaN],
		[1, Number.POSITIVE_INFINITY],
		[-1, Number.NEGATIVE_INFINITY],
		[Number.NaN, 0],
	];
	for (const [x, y] of edges) {
		pow.push([bits(x), bits(y), bits(x ** y)]);
	}
	const hypot: [string, string, string][] = [];
	for (let i = 0; i < 200; i++) {
		const a = mathPrng.range(-60, 60);
		const b = i % 7 === 0 ? 0 : mathPrng.range(-60, 60);
		hypot.push([bits(a), bits(b), bits(Math.hypot(a, b))]);
	}
	for (const [a, b] of [
		[0, 0],
		[3, 4],
		[-0, 5],
		[1e-300, 1e-300],
		[1e300, 1e300],
	] as const) {
		hypot.push([bits(a), bits(b), bits(Math.hypot(a, b))]);
	}
	const round: [string, string][] = [];
	for (const x of [
		0.5, -0.5, 1.5, -1.5, 2.5, -2.5, 0.49999999999999994, -0.49999999999999994,
		4503599627370495.5, 4503599627370497, -4503599627370497, 254.5, 255.49999,
		-0.0001, 1e20, -1e20,
	]) {
		round.push([bits(x), bits(Math.round(x))]);
	}
	for (let i = 0; i < 100; i++) {
		const x = mathPrng.range(-300, 300);
		round.push([bits(x), bits(Math.round(x))]);
	}
	return { exp, pow, hypot, round };
};

const prngVectors = (): PrngVector[] => {
	const seeds: Buffer[] = [
		Buffer.alloc(16),
		Buffer.from("0123456789abcdef", "utf-8"),
		Buffer.from("fedcba9876543210", "utf-8"),
		Buffer.from("00112233445566778899aabbccddeeff", "hex"),
		Buffer.from("ffffffffffffffffffffffffffffffff", "hex"),
		Buffer.from("00112233445566778899aabbccddeeff0102030405", "hex"),
		seedAt(1),
		seedAt(77),
	];
	return seeds.map((seed): PrngVector => {
		const raw = createPrng(seed);
		const uint32: number[] = [];
		for (let i = 0; i < 24; i++) uint32.push(raw.next() * 4294967296);
		const prng = createPrng(seed);
		const next: string[] = [];
		for (let i = 0; i < 8; i++) next.push(bits(prng.next()));
		const int: PrngVector["int"] = [];
		for (const [min, max] of [
			[0, 0],
			[3, 7],
			[-5, 5],
			[2, 3],
			[0, 1000000],
			[-2147483648, 2147483647],
		] as const) {
			int.push({ min, max, value: prng.int(min, max) });
		}
		const range: PrngVector["range"] = [];
		for (const [min, max] of [
			[0, 1],
			[-20, 20],
			[0.26, 0.48],
			[5, 5],
			[10, -10],
		] as const) {
			range.push({ min, max, value: bits(prng.range(min, max)) });
		}
		const pick: PrngVector["pick"] = [];
		for (const length of [1, 2, 6, 10, 97]) {
			const items = Array.from({ length }, (_, i): number => i);
			pick.push({ length, index: prng.pick(items) });
		}
		return { seed: hex(seed), uint32, next, int, range, pick };
	});
};

const hslVectors = (): HslVector[] => {
	const out: HslVector[] = [];
	for (const h of [-725, -30, 0, 59.9, 60, 180, 268.5, 359.99, 720.25]) {
		for (const s of [0, 0.3, 0.55, 1]) {
			for (const l of [0, 0.4, 0.5, 0.72, 1]) {
				out.push({ h, s, l, rgb: rgbBits(hslToRgb(h, s, l)) });
			}
		}
	}
	return out;
};

const colourAt = (prng: Prng): [number, number, number] => [
	prng.int(0, 255),
	prng.int(0, 255),
	prng.int(0, 255),
];

const toRgb = ([r, g, b]: [number, number, number]): Rgb => ({ r, g, b });

const contrastVectors = (): ContrastVector[] => {
	const prng = createPrng(seedAt(9_001));
	const pairs: [[number, number, number], [number, number, number]][] = [
		[
			[0, 0, 0],
			[255, 255, 255],
		],
		[
			[90, 120, 200],
			[90, 120, 200],
		],
		[
			[200, 60, 60],
			[60, 200, 60],
		],
		[
			[10, 10, 10],
			[11, 10, 10],
		],
	];
	for (let i = 0; i < 50; i++) pairs.push([colourAt(prng), colourAt(prng)]);
	return pairs.map(
		([a, b]): ContrastVector => ({
			a,
			b,
			luminanceA: bits(relativeLuminance(toRgb(a))),
			contrast: bits(contrastRatio(toRgb(a), toRgb(b))),
			worstCase: bits(worstCaseContrast(toRgb(a), toRgb(b))),
			simulatedA: VISION_TYPES.map((vision) =>
				rgbBits(simulateVision(toRgb(a), vision)),
			),
		}),
	);
};

const bestPairVectors = (): BestPairVector[] => {
	const prng = createPrng(seedAt(9_002));
	const out: BestPairVector[] = [];
	for (let i = 0; i < 40; i++) {
		const count = i % 6;
		const colours: Rgb[] = [];
		for (let c = 0; c < count; c++) {
			colours.push({
				r: prng.range(0, 255),
				g: prng.range(0, 255),
				b: prng.range(0, 255),
			});
		}
		out.push({
			colours: colours.map(rgbBits),
			best: bits(bestPairContrast(colours)),
		});
	}
	return out;
};

const coverageVectors = (): [string, string][] => {
	const out: [string, string][] = [];
	for (let d = -3; d <= 3; d += 0.125) {
		out.push([bits(d), bits(coverageFromDistance(d))]);
	}
	for (const d of [-0.5, 0.5, 0.49999, -0.49999, 0.1]) {
		out.push([bits(d), bits(coverageFromDistance(d))]);
	}
	return out;
};

const rimGeometryVectors = (): Vectors["rimGeometry"] =>
	[0, 1, 10, 20, 33, 34, 44, 61, 64, 100, 180, 300].map((size) => {
		const rim = pieceRimGeometry(size);
		return { size, plateau: bits(rim.plateau), width: bits(rim.width) };
	});

const paletteVectors = (): PaletteVector[] => {
	const out: PaletteVector[] = [];
	for (const count of [0, 1, 2, 3, 4, 5, 6, 8]) {
		for (let i = 0; i < 6; i++) {
			const prng = createPrng(seedAt(i + count * 1000));
			const colours = drawPalette(prng, count).map(rgbBits);
			out.push({
				seed: hex(seedAt(i + count * 1000)),
				count,
				colours,
				nextAfter: bits(prng.next()),
			});
		}
	}
	return out;
};

const shapeVectors = (): ShapeVector[] => {
	const out: ShapeVector[] = [];
	const sizes = [1, 2, 8, 20, 44, 61, 64, 120, 180];
	for (let i = 0; i < 54; i++) {
		const size = sizes[i % sizes.length] ?? 44;
		const seed = seedAt(i + 20_000);
		const prng = createPrng(seed);
		const shape = createNotchShape(prng, size);
		const grid = Buffer.alloc(size * size * 8);
		for (let y = 0; y < size; y++) {
			for (let x = 0; x < size; x++) {
				grid.writeDoubleLE(shape.distance(x, y), (y * size + x) * 8);
			}
		}
		const samples: ShapeVector["samples"] = [];
		for (const [x, y] of [
			[-3, -3],
			[size / 2, size / 2],
			[size / 3, size * 0.75],
			[size + 2.5, -1.25],
		] as const) {
			samples.push({ x, y, d: bits(shape.distance(x, y)) });
		}
		out.push({
			seed: hex(seed),
			size,
			gridSha256: sha256(grid),
			samples,
			nextAfter: bits(prng.next()),
		});
	}
	return out;
};

const backgroundVectors = (): BackgroundVector[] => {
	const out: BackgroundVector[] = [];
	const dims: [number, number][] = [
		[0, 0],
		[0, 5],
		[5, 0],
		[1, 1],
		[7, 3],
		[60, 40],
		[240, 160],
		[300, 200],
		[2, 400],
		[700, 3],
	];
	let n = 0;
	for (const [width, height] of dims) {
		const count = width * height > 20_000 ? 4 : 8;
		for (let i = 0; i < count; i++) {
			const seed = seedAt(n++ + 30_000);
			const prng = createPrng(seed);
			const image = generateBackground(prng, width, height);
			out.push({
				seed: hex(seed),
				width,
				height,
				image: imageDigest(image),
				nextAfter: bits(prng.next()),
			});
		}
	}
	for (const seed of [
		Buffer.alloc(16),
		Buffer.from("0123456789abcdef", "utf-8"),
		Buffer.from("fedcba9876543210", "utf-8"),
	]) {
		const prng = createPrng(seed);
		const image = generateBackground(prng, 300, 200);
		out.push({
			seed: hex(seed),
			width: 300,
			height: 200,
			image: imageDigest(image),
			nextAfter: bits(prng.next()),
		});
	}
	return out;
};

const decoyVectors = (): DecoyVector[] => {
	const out: DecoyVector[] = [];
	const cases: {
		targetCount: number;
		notchSize: number;
		notch: NotchPlacement;
		edgeDarkness: number;
		bodyBrightness: number;
		holeDarken: number;
	}[] = [
		{
			targetCount: 0,
			notchSize: 44,
			notch: { targetX: 220, targetY: 140 },
			edgeDarkness: 20,
			bodyBrightness: 4,
			holeDarken: 0.7,
		},
		{
			targetCount: -3,
			notchSize: 44,
			notch: { targetX: 220, targetY: 140 },
			edgeDarkness: 20,
			bodyBrightness: 4,
			holeDarken: 0.7,
		},
		{
			targetCount: 1,
			notchSize: 44,
			notch: { targetX: 220, targetY: 140 },
			edgeDarkness: 20,
			bodyBrightness: 4,
			holeDarken: 0.7,
		},
		{
			targetCount: 3,
			notchSize: 44,
			notch: { targetX: 220, targetY: 140 },
			edgeDarkness: 20,
			bodyBrightness: 4,
			holeDarken: 0.7,
		},
		{
			targetCount: 5,
			notchSize: 44,
			notch: { targetX: 150, targetY: 100 },
			edgeDarkness: 90,
			bodyBrightness: 40,
			holeDarken: 0.95,
		},
		{
			targetCount: 8,
			notchSize: 61,
			notch: { targetX: 10, targetY: 190 },
			edgeDarkness: 0,
			bodyBrightness: -12,
			holeDarken: 0,
		},
		{
			targetCount: 2.4,
			notchSize: 180,
			notch: { targetX: 150, targetY: 100 },
			edgeDarkness: 20,
			bodyBrightness: 4,
			holeDarken: 0.5,
		},
		{
			targetCount: 30,
			notchSize: 20,
			notch: { targetX: 299.5, targetY: 0.25 },
			edgeDarkness: 255,
			bodyBrightness: 255,
			holeDarken: 1,
		},
	];
	let n = 0;
	for (const c of cases) {
		for (let i = 0; i < 3; i++) {
			const backgroundSeed = seedAt(n + 40_000);
			const decoySeed = seedAt(n + 50_000);
			n++;
			const background = generateBackground(
				createPrng(backgroundSeed),
				300,
				200,
			);
			const prng = createPrng(decoySeed);
			paintDecoys({
				background,
				prng,
				targetCount: c.targetCount,
				notchSize: c.notchSize,
				notch: c.notch,
				edgeDarkness: c.edgeDarkness,
				bodyBrightness: c.bodyBrightness,
				holeDarken: c.holeDarken,
			});
			out.push({
				backgroundSeed: hex(backgroundSeed),
				decoySeed: hex(decoySeed),
				width: 300,
				height: 200,
				...c,
				image: imageDigest(background),
				nextAfter: bits(prng.next()),
			});
		}
	}
	return out;
};

const decoyPieceVectors = (): DecoyPieceVector[] => {
	const out: DecoyPieceVector[] = [];
	const cases: [number, number, number, number, number, number][] = [
		[44, 150, 100, 0, 0, 0],
		[44, 150, 100, 20, 4, 0.7],
		[44, 0, 0, 20, 4, 0.7],
		[44, 299.5, 199.5, 20, 4, 0.7],
		[61, 30.25, 170.75, 90, 40, 0.95],
		[180, 150, 100, 20, -4, 0.3],
		[8, 77.5, 22.5, 255, 255, 1],
		[44, -30, 250, 20, 4, 0.7],
	];
	let n = 0;
	for (const [
		size,
		cx,
		cy,
		edgeDarkness,
		bodyBrightness,
		holeDarken,
	] of cases) {
		const backgroundSeed = seedAt(n + 60_000);
		const decoySeed = seedAt(n + 61_000);
		n++;
		const background = generateBackground(createPrng(backgroundSeed), 300, 200);
		paintDecoyPiece({
			background,
			shape: createNotchShape(createPrng(decoySeed), size),
			size,
			cx,
			cy,
			edgeDarkness,
			bodyBrightness,
			holeDarken,
		});
		out.push({
			backgroundSeed: hex(backgroundSeed),
			decoySeed: hex(decoySeed),
			size,
			cx,
			cy,
			edgeDarkness,
			bodyBrightness,
			holeDarken,
			image: imageDigest(background),
		});
	}
	return out;
};

const cutVectors = (): CutVector[] => {
	const out: CutVector[] = [];
	const cases: {
		width: number;
		height: number;
		size: number;
		placement: NotchPlacement;
		holeDarken: number;
	}[] = [
		{
			width: 300,
			height: 200,
			size: 44,
			placement: { targetX: 200, targetY: 100 },
			holeDarken: 0.55,
		},
		{
			width: 300,
			height: 200,
			size: 44,
			placement: { targetX: 300, targetY: 0 },
			holeDarken: 0.55,
		},
		{
			width: 300,
			height: 200,
			size: 44,
			placement: { targetX: -100, targetY: -100 },
			holeDarken: 0.55,
		},
		{
			width: 240,
			height: 160,
			size: 64,
			placement: { targetX: 120, targetY: 80 },
			holeDarken: 0.55,
		},
		{
			width: 300,
			height: 200,
			size: 180,
			placement: { targetX: 150, targetY: 100 },
			holeDarken: 0.2,
		},
		{
			width: 300,
			height: 200,
			size: 400,
			placement: { targetX: 150, targetY: 100 },
			holeDarken: 0,
		},
		{
			width: 300,
			height: 200,
			size: 61,
			placement: { targetX: 12.5, targetY: 187.5 },
			holeDarken: 1,
		},
		{
			width: 60,
			height: 40,
			size: 9,
			placement: { targetX: 30.4, targetY: 19.6 },
			holeDarken: 0.55,
		},
		{
			width: 300,
			height: 200,
			size: 1,
			placement: { targetX: 150, targetY: 100 },
			holeDarken: 0.55,
		},
	];
	let n = 0;
	for (const c of cases) {
		for (let i = 0; i < 4; i++) {
			const seed = seedAt(n++ + 70_000);
			const prng = createPrng(seed);
			const background = generateBackground(prng, c.width, c.height);
			const shape = createNotchShape(prng, c.size);
			const { background: cut, piece } = cutNotch({
				prng,
				background,
				shape,
				size: c.size,
				placement: c.placement,
				holeDarken: c.holeDarken,
			});
			out.push({
				seed: hex(seed),
				...c,
				background: imageDigest(cut),
				piece: imageDigest(piece),
				nextAfter: bits(prng.next()),
			});
		}
	}
	return out;
};

const DEFAULT_GEOMETRY: PuzzleGeometry = {
	width: 300,
	height: 200,
	notchSize: 44,
};
const DEFAULT_SETTINGS: PuzzleRenderSettings = {
	decoyCount: 5,
	decoyEdgeDarkness: 20,
	decoyBodyBrightness: 4,
	holeDarken: 0.55,
	decoyHoleDarken: 0.7,
};

const renderVectors = (): RenderVector[] => {
	const out: RenderVector[] = [];
	const cases: {
		geometry: PuzzleGeometry;
		settings: PuzzleRenderSettings;
		placement: NotchPlacement;
	}[] = [
		{
			geometry: DEFAULT_GEOMETRY,
			settings: DEFAULT_SETTINGS,
			placement: { targetX: 191, targetY: 77 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: DEFAULT_SETTINGS,
			placement: { targetX: 200, targetY: 100 },
		},
		{
			geometry: { ...DEFAULT_GEOMETRY, pieceSize: 61 },
			settings: DEFAULT_SETTINGS,
			placement: { targetX: 191, targetY: 77 },
		},
		{
			geometry: { ...DEFAULT_GEOMETRY, pieceSize: 180 },
			settings: DEFAULT_SETTINGS,
			placement: { targetX: 150, targetY: 100 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...DEFAULT_SETTINGS, decoyCount: 0 },
			placement: { targetX: 150, targetY: 100 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...DEFAULT_SETTINGS, decoyCount: 8 },
			placement: { targetX: 221, targetY: 77 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...DEFAULT_SETTINGS, decoyEdgeDarkness: 90 },
			placement: { targetX: 191, targetY: 77 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...DEFAULT_SETTINGS, decoyBodyBrightness: 40 },
			placement: { targetX: 191, targetY: 77 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...DEFAULT_SETTINGS, holeDarken: 0.2 },
			placement: { targetX: 191, targetY: 77 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...DEFAULT_SETTINGS, decoyHoleDarken: 0.95 },
			placement: { targetX: 191, targetY: 77 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: DEFAULT_SETTINGS,
			placement: { targetX: 0, targetY: 0 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: DEFAULT_SETTINGS,
			placement: { targetX: 300, targetY: 200 },
		},
		{
			geometry: { width: 240, height: 160, notchSize: 30, pieceSize: 64 },
			settings: { ...DEFAULT_SETTINGS, decoyCount: 3 },
			placement: { targetX: 120.5, targetY: 79.5 },
		},
		{
			geometry: { width: 300, height: 200, notchSize: 44, pieceSize: 330 },
			settings: DEFAULT_SETTINGS,
			placement: { targetX: 150, targetY: 100 },
		},
	];
	let n = 0;
	for (const c of cases) {
		for (let i = 0; i < 3; i++) {
			const backgroundSeed = seedAt(n + 80_000);
			const renderSeed = seedAt(n + 90_000);
			n++;
			const background = generateBackground(
				createPrng(backgroundSeed),
				c.geometry.width,
				c.geometry.height,
			);
			const rendered = renderPuzzleToRgba({
				background,
				placement: c.placement,
				geometry: c.geometry,
				settings: c.settings,
				seed: renderSeed,
				rendererVersion: 1,
			});
			out.push({
				backgroundSeed: hex(backgroundSeed),
				renderSeed: hex(renderSeed),
				...c,
				background: imageDigest(rendered.background),
				piece: imageDigest(rendered.piece),
				pieceSize: rendered.pieceSize,
			});
		}
	}
	return out;
};

const trigPrng: Prng = createPrng(seedAt(434_343));

const trigVectors = (): TrigVectors => {
	const specials = [
		0,
		-0,
		Number.NaN,
		Number.POSITIVE_INFINITY,
		Number.NEGATIVE_INFINITY,
		Math.PI,
		-Math.PI,
		Math.PI / 2,
		-Math.PI / 2,
		Math.PI / 4,
		0.6744,
		-0.6744,
		1e-9,
		-1e-9,
		1e-300,
		2.4375,
		1.1875,
		0.4375,
		0.6875,
		1e20,
		1e6,
		823_550,
	];
	const unary = (fn: (x: number) => number): [string, string][] => {
		const out: [string, string][] = [];
		for (const x of specials) out.push([bits(x), bits(fn(x))]);
		for (const [min, max, n] of [
			[-1, 1, 150],
			[-Math.PI / 2, Math.PI / 2, 300],
			[-8, 8, 200],
			[-800, 800, 300],
		] as const) {
			for (let i = 0; i < n; i++) {
				const x = trigPrng.range(min, max);
				out.push([bits(x), bits(fn(x))]);
			}
		}
		return out;
	};
	const atan2: [string, string, string][] = [];
	for (const y of specials) {
		for (const x of [
			0,
			-0,
			1,
			-1,
			3,
			-3,
			Number.NaN,
			Number.POSITIVE_INFINITY,
			Number.NEGATIVE_INFINITY,
			1e-300,
			1e300,
		]) {
			atan2.push([bits(y), bits(x), bits(Math.atan2(y, x))]);
		}
	}
	for (let i = 0; i < 800; i++) {
		const scale = i % 4 === 0 ? 2 : 400;
		const y = trigPrng.range(-scale, scale);
		const x = i % 9 === 0 ? 1 : trigPrng.range(-scale, scale);
		atan2.push([bits(y), bits(x), bits(Math.atan2(y, x))]);
	}
	for (let i = 0; i < 200; i++) {
		const y = Math.round(trigPrng.range(-60, 60)) + 0.5 * (i % 2);
		const x = Math.round(trigPrng.range(-60, 60));
		atan2.push([bits(y), bits(x), bits(Math.atan2(y, x))]);
	}
	return {
		sin: unary(Math.sin),
		cos: unary(Math.cos),
		tan: unary(Math.tan),
		atan2,
	};
};

/** Every number of an effect, in the order it is declared. */
const effectNumbers = (effect: BoardEffect): number[] => {
	switch (effect.kind) {
		case "stripes":
		case "sawtooth":
			return [effect.angle, effect.period, effect.amplitude];
		case "waves":
			return [
				effect.angle,
				effect.period,
				effect.amplitude,
				effect.wavelength,
				effect.sway,
			];
		case "polynomial":
			return [
				effect.angle,
				effect.period,
				effect.amplitude,
				...effect.coefficients,
				effect.mid,
				effect.halfRange,
			];
		case "tangent":
			return [effect.angle, effect.period, effect.amplitude, effect.limit];
		case "dots":
			return [effect.spacing, effect.radius, effect.amplitude];
		case "blotches":
			return effect.blotches.flatMap((b) => [b.x, b.y, b.sigma, b.gain]);
		case "rings":
			return [effect.x, effect.y, effect.period, effect.amplitude];
		case "swirl":
			return [
				effect.x,
				effect.y,
				effect.degreesPerTurn,
				effect.degreesPerPixel,
			];
		case "scribbles":
			return [
				...effect.strokes.flatMap((stroke) => [
					stroke.length,
					...stroke.flatMap((p) => [p.x, p.y]),
				]),
				effect.width,
				effect.darkness,
			];
		case "cells":
			return [
				...effect.sites.flatMap((site) => [
					site.x,
					site.y,
					site.hue,
					site.gain,
				]),
				effect.softness,
			];
		case "marble":
			return [
				...effect.octaves.flatMap((o) => [
					o.spacing,
					o.columns,
					o.rows,
					...o.values,
				]),
				effect.angle,
				effect.frequency,
				effect.turbulence,
				effect.amplitude,
				effect.hue,
			];
	}
};

const numbersSha256 = (effects: BoardEffect[]): string =>
	createHash("sha256")
		.update(effects.flatMap(effectNumbers).map(bits).join(""))
		.digest("hex");

const PRESENTATION_SIZES: [number, number][] = [
	[300, 200],
	[60, 40],
	[240, 160],
	[1, 1],
];

const presentationVectors = (): PresentationVector[] => {
	const out: PresentationVector[] = [];
	for (let i = 0; i < 400; i++) {
		const seed = seedAt(i + 100_000);
		const [width, height] = PRESENTATION_SIZES[
			i % PRESENTATION_SIZES.length
		] ?? [300, 200];
		const prng = createPrng(seed);
		const p = samplePresentation(prng, width, height);
		out.push({
			seed: hex(seed),
			width,
			height,
			recess: [
				bits(p.recess.lightAngle),
				bits(p.recess.lightBias),
				bits(p.recess.desaturate),
			],
			kinds: p.effects.map((e) => e.kind),
			numbersSha256: numbersSha256(p.effects),
			pieceOffset: [bits(p.pieceOffset.x), bits(p.pieceOffset.y)],
			nextAfter: bits(prng.next()),
		});
	}
	return out;
};

const STYLES: StyleCase[] = [
	EVEN_RECESS_STYLE,
	{ lightAngle: 0.3, lightBias: 0.8, desaturate: 0 },
	{ lightAngle: 4.1, lightBias: 0.25, desaturate: 0.6 },
	{ lightAngle: 2 * Math.PI - 0.01, lightBias: 1, desaturate: 0.2 },
	{ lightAngle: -1, lightBias: 0.5, desaturate: 1 },
];

const recessShadowVectors = (): Vectors["recessShadows"] => {
	const out: Vectors["recessShadows"] = [];
	const prng = createPrng(seedAt(110_000));
	for (let i = 0; i < 300; i++) {
		const style = STYLES[i % STYLES.length] ?? EVEN_RECESS_STYLE;
		const size = [44, 61, 9, 180][i % 4] ?? 44;
		const d = i % 11 === 0 ? -3 : prng.range(-6, 2);
		const lx = i % 13 === 0 ? size / 2 : prng.range(-3, size + 3);
		const ly = i % 17 === 0 ? size / 2 : prng.range(-3, size + 3);
		const strength = i % 2 === 0 ? 0.45 : 0.35;
		const inputs = [
			d,
			lx,
			ly,
			size,
			strength,
			style.lightAngle,
			style.lightBias,
			style.desaturate,
		];
		out.push({
			inputs: inputs.map(bits),
			value: bits(recessShadow(d, lx, ly, size, strength, style)),
		});
	}
	return out;
};

const towardsGreyVectors = (): Vectors["towardsGrey"] => {
	const out: Vectors["towardsGrey"] = [];
	const prng = createPrng(seedAt(111_000));
	for (let i = 0; i < 200; i++) {
		const [r, g, b] = [prng.int(0, 255), prng.int(0, 255), prng.int(0, 255)];
		const amount = i % 5 === 0 ? 0 : i % 7 === 0 ? 1 : prng.next();
		const [gr, gg, gb] = towardsGrey(r, g, b, amount);
		out.push({
			inputs: [r, g, b, amount].map(bits),
			value: [bits(gr), bits(gg), bits(gb)],
		});
	}
	return out;
};

const solidSquare = (size: number, inset: number): RgbaImage => {
	const data = Buffer.alloc(size * size * 4);
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const i = (y * size + x) * 4;
			data[i] = (x * 37 + y * 11) % 256;
			data[i + 1] = (x * 5 + y * 53 + 90) % 256;
			data[i + 2] = (x * y + 200) % 256;
			const inside =
				x >= inset && x < size - inset && y >= inset && y < size - inset;
			data[i + 3] = inside ? 255 : (x + y) % 3 === 0 ? 0 : 128;
		}
	}
	return { data, width: size, height: size };
};

const FIXED_EFFECTS: { name: string; effect: BoardEffect }[] = [
	{
		name: "stripes",
		effect: { kind: "stripes", angle: 0.7, period: 12, amplitude: 0.1 },
	},
	{
		name: "stripes flat",
		effect: { kind: "stripes", angle: 0, period: 10, amplitude: 0.1 },
	},
	{
		name: "waves",
		effect: {
			kind: "waves",
			angle: 2.1,
			period: 11,
			amplitude: 0.12,
			wavelength: 40,
			sway: 6,
		},
	},
	{
		name: "sawtooth",
		effect: { kind: "sawtooth", angle: 0, period: 20, amplitude: 0.1 },
	},
	{
		name: "sawtooth steep",
		effect: { kind: "sawtooth", angle: 3.0, period: 7.3, amplitude: 1.5 },
	},
	{
		name: "polynomial",
		effect: {
			kind: "polynomial",
			angle: 0,
			period: 40,
			amplitude: 0.1,
			coefficients: [0, 0, 1],
			mid: 0.5,
			halfRange: 0.5,
		},
	},
	{
		name: "polynomial clipped",
		effect: {
			kind: "polynomial",
			angle: 1.2,
			period: 17,
			amplitude: 0.3,
			coefficients: [0.3, -2, 4, -1.5],
			mid: 0.1,
			halfRange: 0.2,
		},
	},
	{
		name: "tangent",
		effect: { kind: "tangent", angle: 0, period: 40, amplitude: 0.1, limit: 4 },
	},
	{
		name: "tangent tilted",
		effect: {
			kind: "tangent",
			angle: 0.9,
			period: 14.5,
			amplitude: 0.12,
			limit: 2,
		},
	},
	{
		name: "dots",
		effect: { kind: "dots", spacing: 12, radius: 3, amplitude: 0.16 },
	},
	{
		name: "blotches",
		effect: {
			kind: "blotches",
			blotches: [
				{ x: 5, y: 5, sigma: 8, gain: 0.86 },
				{ x: 30, y: 12, sigma: 25, gain: 1.12 },
				{ x: -10, y: 40, sigma: 12.5, gain: 1.05 },
			],
		},
	},
	{ name: "blotches none", effect: { kind: "blotches", blotches: [] } },
	{
		name: "rings",
		effect: { kind: "rings", x: 3, y: 3, period: 8, amplitude: 0.15 },
	},
	{
		name: "swirl",
		effect: {
			kind: "swirl",
			x: 0,
			y: 0,
			degreesPerTurn: 0,
			degreesPerPixel: 4,
		},
	},
	{
		name: "swirl centred",
		effect: {
			kind: "swirl",
			x: 20,
			y: 20,
			degreesPerTurn: -90,
			degreesPerPixel: 0.8,
		},
	},
	{
		name: "scribbles",
		effect: {
			kind: "scribbles",
			strokes: [
				[
					{ x: 0, y: 10 },
					{ x: 19, y: 10 },
				],
				[
					{ x: 3.5, y: -4 },
					{ x: 3.5, y: -4 },
					{ x: 30, y: 33.25 },
					{ x: 60, y: 2 },
				],
				[{ x: 10, y: 10 }],
				[],
			],
			width: 2,
			darkness: 0.25,
		},
	},
	{
		name: "cells",
		effect: {
			kind: "cells",
			sites: [
				{ x: 5, y: 20, hue: 0, gain: 0.9 },
				{ x: 35, y: 20, hue: 0, gain: 1.1 },
			],
			softness: 4,
		},
	},
	{
		name: "cells hued",
		effect: {
			kind: "cells",
			sites: [
				{ x: 5, y: 20, hue: 40, gain: 0.9 },
				{ x: 35, y: 20, hue: -50, gain: 1.1 },
				{ x: 20, y: 0, hue: 10, gain: 1 },
			],
			softness: 10,
		},
	},
	{
		name: "cells one",
		effect: {
			kind: "cells",
			sites: [{ x: 7, y: 7, hue: 33, gain: 1.07 }],
			softness: 3,
		},
	},
	{ name: "cells none", effect: { kind: "cells", sites: [], softness: 3 } },
	{
		name: "marble",
		effect: {
			kind: "marble",
			octaves: [
				{ spacing: 20, columns: 4, rows: 4, values: Array(16).fill(0.5) },
			],
			angle: 0,
			frequency: 0.2,
			turbulence: 2,
			amplitude: 0.1,
			hue: 0,
		},
	},
	{
		name: "marble octaves",
		effect: {
			kind: "marble",
			octaves: [
				{
					spacing: 15,
					columns: 3,
					rows: 2,
					values: [0.1, -0.9, 0.4, 0.7, -0.2, 1],
				},
				{
					spacing: 7.5,
					columns: 2,
					rows: 3,
					values: [-1, 0.25, 0.5, -0.75, 0.9, 0],
				},
			],
			angle: 1.3,
			frequency: 0.07,
			turbulence: 6,
			amplitude: 0.12,
			hue: 22,
		},
	},
];

const fixedEffectVectors = (): FixedEffectVector[] => {
	const out: FixedEffectVector[] = [];
	const images = [
		{ size: 20, inset: 0 },
		{ size: 40, inset: 5 },
		{ size: 61, inset: 0 },
	];
	const offsets: [number, number][] = [
		[0, 0],
		[3, 0],
		[-17.25, 120.5],
	];
	for (const { name, effect } of FIXED_EFFECTS) {
		for (const image of images) {
			for (const offset of offsets) {
				const target = solidSquare(image.size, image.inset);
				applyEffects(target, [effect], offset[0], offset[1]);
				out.push({ name, effect, image, offset, result: imageDigest(target) });
			}
		}
	}
	const target = solidSquare(30, 2);
	const all = FIXED_EFFECTS.map((e) => e.effect);
	applyEffects(target, all, 1, 2);
	out.push({
		name: "all",
		effect: { kind: "blotches", blotches: [] },
		image: { size: 30, inset: 2 },
		offset: [1, 2],
		result: imageDigest(target),
	});
	return out;
};

const sampledEffectVectors = (): SampledEffectVector[] => {
	const out: SampledEffectVector[] = [];
	for (let i = 0; i < 48; i++) {
		const presentationSeed = seedAt(i + 120_000);
		const backgroundSeed = seedAt(i + 121_000);
		const p = samplePresentation(createPrng(presentationSeed), 300, 200);
		const board = generateBackground(createPrng(backgroundSeed), 300, 200);
		applyEffects(board, p.effects, 0, 0);
		const piece = solidSquare(44, 6);
		applyEffects(piece, p.effects, p.pieceOffset.x, p.pieceOffset.y);
		out.push({
			presentationSeed: hex(presentationSeed),
			backgroundSeed: hex(backgroundSeed),
			board: imageDigest(board),
			piece: imageDigest(piece),
		});
	}
	return out;
};

const randomImage = (
	seed: Buffer,
	width: number,
	height: number,
): RgbaImage => {
	const prng = createPrng(seed);
	const data = Buffer.alloc(width * height * 4);
	for (let i = 0; i < data.length; i++) {
		data[i] = i % 4 === 3 ? prng.int(0, 255) : Math.floor(prng.next() * 256);
	}
	return { data, width, height };
};

const regrainVectors = (): RegrainVector[] => {
	const out: RegrainVector[] = [];
	const sizes: [number, number][] = [
		[1, 1],
		[2, 3],
		[3, 1],
		[13, 9],
		[44, 44],
		[300, 200],
	];
	let n = 0;
	for (const [width, height] of sizes) {
		for (let i = 0; i < 3; i++) {
			const imageSeed = seedAt(n + 130_000);
			const seed = seedAt(n + 131_000);
			n++;
			const image = randomImage(imageSeed, width, height);
			regrain(image, seed);
			out.push({
				imageSeed: hex(imageSeed),
				width,
				height,
				seed: hex(seed),
				result: imageDigest(image),
			});
		}
	}
	return out;
};

const regrainSeedVectors = (): Vectors["regrainSeeds"] => {
	const out: Vectors["regrainSeeds"] = [];
	for (let i = 0; i < 20; i++) {
		const seed = seedAt(i + 140_000);
		const prng = createPrng(seed);
		out.push({
			seed: hex(seed),
			regrainSeed: hex(drawRegrainSeed(prng)),
			nextAfter: bits(prng.next()),
		});
	}
	return out;
};

const styledDecoyVectors = (): StyledDecoyVector[] => {
	const out: StyledDecoyVector[] = [];
	const layout = (
		lookalikes: number,
		clearance = DECOY_CLEARANCE,
		attempts = DECOY_PLACEMENT_ATTEMPTS,
	): DecoyLayout => ({
		lookalikes,
		clearance,
		attempts,
	});
	const cases: (Omit<
		StyledDecoyVector,
		"backgroundSeed" | "decoySeed" | "image" | "nextAfter" | "start"
	> & { start?: { cx: number; cy: number } })[] = [];
	const base = {
		targetCount: 3,
		notchSize: 44,
		notch: { targetX: 200, targetY: 100 },
		edgeDarkness: 12,
		bodyBrightness: 4,
		holeDarken: 0.84,
	};
	for (const lookalikes of [0, 1, 2, 3, 10, 2.5, -1]) {
		cases.push({
			...base,
			sharedShape: true,
			style: STYLES[1] ?? null,
			layout: layout(lookalikes),
		});
	}
	cases.push({
		...base,
		targetCount: 8,
		sharedShape: true,
		style: STYLES[2] ?? null,
		layout: layout(4),
	});
	cases.push({
		...base,
		targetCount: 12,
		notchSize: 90,
		sharedShape: true,
		style: STYLES[3] ?? null,
		layout: layout(6),
	});
	cases.push({
		...base,
		targetCount: 6,
		sharedShape: true,
		style: STYLES[4] ?? null,
		layout: layout(3, 2.5, 3),
	});
	cases.push({
		...base,
		targetCount: 5,
		sharedShape: true,
		style: null,
		layout: layout(2, 0, 1),
	});
	cases.push({
		...base,
		targetCount: 0,
		sharedShape: true,
		style: STYLES[1] ?? null,
		layout: layout(2),
	});
	cases.push({
		...base,
		targetCount: 4,
		notchSize: 20,
		notch: { targetX: 299.5, targetY: 0.25 },
		sharedShape: true,
		style: STYLES[0] ?? null,
		layout: layout(4),
	});
	cases.push({
		...base,
		targetCount: 5,
		sharedShape: false,
		style: STYLES[2] ?? null,
		layout: layout(3),
	});
	cases.push({
		...base,
		targetCount: 5,
		sharedShape: true,
		style: STYLES[2] ?? null,
		layout: null,
	});
	cases.push({
		...base,
		targetCount: 5,
		sharedShape: false,
		style: STYLES[1] ?? null,
		layout: null,
	});
	// A decoy pinned at or beside the piece's start: with and without a layout and a shared
	// shape, with and without lookalikes, too close to the real hole to be drawn, and off the
	// board.
	const startCases: { start: { cx: number; cy: number }; sharedShape: boolean; layout: DecoyLayout | null; targetCount: number }[] = [
		{ start: { cx: 60, cy: 100 }, sharedShape: true, layout: layout(2), targetCount: 5 },
		{ start: { cx: 60, cy: 100 }, sharedShape: true, layout: layout(0), targetCount: 5 },
		{ start: { cx: 60, cy: 100 }, sharedShape: false, layout: layout(2), targetCount: 5 },
		{ start: { cx: 60, cy: 100 }, sharedShape: true, layout: null, targetCount: 5 },
		{ start: { cx: 60, cy: 100 }, sharedShape: false, layout: null, targetCount: 5 },
		{ start: { cx: 60, cy: 100 }, sharedShape: true, layout: layout(1), targetCount: 1 },
		{ start: { cx: 60, cy: 100 }, sharedShape: true, layout: layout(4), targetCount: 2 },
		{ start: { cx: 195, cy: 80 }, sharedShape: true, layout: layout(2), targetCount: 5 },
		{ start: { cx: 0, cy: 200 }, sharedShape: true, layout: layout(3), targetCount: 6 },
		{ start: { cx: 75.25, cy: 33.5 }, sharedShape: true, layout: layout(2, 2.5, 3), targetCount: 5 },
	];
	for (const c of startCases) {
		cases.push({ ...base, style: STYLES[0] ?? null, ...c });
	}
	let n = 0;
	for (const c of cases) {
		for (let i = 0; i < 3; i++) {
			const backgroundSeed = seedAt(n + 150_000);
			const decoySeed = seedAt(n + 151_000);
			n++;
			const background = generateBackground(
				createPrng(backgroundSeed),
				300,
				200,
			);
			const prng = createPrng(decoySeed);
			const shape = c.sharedShape
				? createNotchShape(prng, c.notchSize)
				: undefined;
			paintDecoys({
				background,
				prng,
				targetCount: c.targetCount,
				shape,
				notchSize: c.notchSize,
				notch: c.notch,
				edgeDarkness: c.edgeDarkness,
				bodyBrightness: c.bodyBrightness,
				holeDarken: c.holeDarken,
				...(c.style && { style: c.style }),
				...(c.layout && { layout: c.layout }),
				...(c.start && { start: c.start }),
			});
			out.push({
				backgroundSeed: hex(backgroundSeed),
				decoySeed: hex(decoySeed),
				...c,
				start: c.start ?? null,
				image: imageDigest(background),
				nextAfter: bits(prng.next()),
			});
		}
	}
	return out;
};

const styledDecoyPieceVectors = (): StyledDecoyPieceVector[] => {
	const out: StyledDecoyPieceVector[] = [];
	const cases: [number, number, number, number, number, number][] = [
		[44, 150, 100, 0, 0, 0],
		[44, 150, 100, 12, 4, 0.84],
		[44, 0, 0, 20, 4, 0.7],
		[61, 30.25, 170.75, 90, 40, 0.95],
		[180, 150, 100, 20, -4, 0.3],
		[8, 77.5, 22.5, 255, 255, 1],
	];
	let n = 0;
	for (const [
		size,
		cx,
		cy,
		edgeDarkness,
		bodyBrightness,
		holeDarken,
	] of cases) {
		for (const style of STYLES) {
			const backgroundSeed = seedAt(n + 160_000);
			const shapeSeed = seedAt(n + 161_000);
			n++;
			const background = generateBackground(
				createPrng(backgroundSeed),
				300,
				200,
			);
			paintDecoyPiece({
				background,
				shape: createNotchShape(createPrng(shapeSeed), size),
				size,
				cx,
				cy,
				edgeDarkness,
				bodyBrightness,
				holeDarken,
				style,
			});
			out.push({
				backgroundSeed: hex(backgroundSeed),
				shapeSeed: hex(shapeSeed),
				size,
				cx,
				cy,
				edgeDarkness,
				bodyBrightness,
				holeDarken,
				style,
				image: imageDigest(background),
			});
		}
	}
	return out;
};

const styledCutVectors = (): StyledCutVector[] => {
	const out: StyledCutVector[] = [];
	const cases: {
		width: number;
		height: number;
		size: number;
		placement: NotchPlacement;
		holeDarken: number;
	}[] = [
		{
			width: 300,
			height: 200,
			size: 44,
			placement: { targetX: 200, targetY: 100 },
			holeDarken: 0.55,
		},
		{
			width: 300,
			height: 200,
			size: 44,
			placement: { targetX: 300, targetY: 0 },
			holeDarken: 0.55,
		},
		{
			width: 240,
			height: 160,
			size: 64,
			placement: { targetX: 120, targetY: 80 },
			holeDarken: 0.2,
		},
		{
			width: 300,
			height: 200,
			size: 180,
			placement: { targetX: 150, targetY: 100 },
			holeDarken: 1,
		},
		{
			width: 60,
			height: 40,
			size: 9,
			placement: { targetX: 30.4, targetY: 19.6 },
			holeDarken: 0.55,
		},
	];
	let n = 0;
	for (const c of cases) {
		for (const style of STYLES) {
			const seed = seedAt(n++ + 170_000);
			const prng = createPrng(seed);
			const background = generateBackground(prng, c.width, c.height);
			const shape = createNotchShape(prng, c.size);
			const { background: cut, piece } = cutNotch({
				prng,
				background,
				shape,
				size: c.size,
				placement: c.placement,
				holeDarken: c.holeDarken,
				style,
			});
			out.push({
				seed: hex(seed),
				...c,
				style,
				background: imageDigest(cut),
				piece: imageDigest(piece),
				nextAfter: bits(prng.next()),
			});
		}
	}
	return out;
};

const V2_SETTINGS: PuzzleRenderSettings = {
	decoyCount: 3,
	decoyEdgeDarkness: 12,
	decoyBodyBrightness: 4,
	holeDarken: 0.55,
	decoyHoleDarken: 0.84,
	lookalikeDecoys: 0,
};

const renderV2Vectors = (): RenderV2Vector[] => {
	const out: RenderV2Vector[] = [];
	const cases: {
		geometry: PuzzleGeometry;
		settings: PuzzleRenderSettings;
		placement: NotchPlacement;
		rendererVersion: PuzzleRendererVersion;
		start?: { x: number; y: number };
	}[] = [
		{
			geometry: DEFAULT_GEOMETRY,
			settings: V2_SETTINGS,
			placement: { targetX: 191, targetY: 77 },
			rendererVersion: 2,
		},
		{
			geometry: { ...DEFAULT_GEOMETRY, pieceSize: 61 },
			settings: V2_SETTINGS,
			placement: { targetX: 200, targetY: 100 },
			rendererVersion: 2,
		},
		{
			geometry: { ...DEFAULT_GEOMETRY, pieceSize: 60 },
			settings: { ...V2_SETTINGS, lookalikeDecoys: 2 },
			placement: { targetX: 200, targetY: 100 },
			rendererVersion: 2,
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...V2_SETTINGS, decoyCount: 8, lookalikeDecoys: 4 },
			placement: { targetX: 221, targetY: 77 },
			rendererVersion: 2,
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...V2_SETTINGS, decoyCount: 0 },
			placement: { targetX: 150, targetY: 100 },
			rendererVersion: 2,
		},
		{
			geometry: { ...DEFAULT_GEOMETRY, pieceSize: 180 },
			settings: { ...V2_SETTINGS, lookalikeDecoys: 1 },
			placement: { targetX: 150, targetY: 100 },
			rendererVersion: 2,
		},
		{
			geometry: { width: 240, height: 160, notchSize: 30, pieceSize: 64 },
			settings: { ...V2_SETTINGS, decoyCount: 5, lookalikeDecoys: 3 },
			placement: { targetX: 120.5, targetY: 79.5 },
			rendererVersion: 2,
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: {
				...V2_SETTINGS,
				holeDarken: 0.2,
				decoyHoleDarken: 0.95,
				decoyEdgeDarkness: 90,
				decoyBodyBrightness: 40,
			},
			placement: { targetX: 0, targetY: 0 },
			rendererVersion: 2,
		},
		{
			geometry: { width: 300, height: 200, notchSize: 44, pieceSize: 330 },
			settings: V2_SETTINGS,
			placement: { targetX: 150, targetY: 100 },
			rendererVersion: 2,
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: {
				decoyCount: 5,
				decoyEdgeDarkness: 20,
				decoyBodyBrightness: 4,
				holeDarken: 0.55,
				decoyHoleDarken: 0.7,
			},
			placement: { targetX: 191, targetY: 77 },
			rendererVersion: 2,
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...V2_SETTINGS, lookalikeDecoys: 2 },
			placement: { targetX: 191, targetY: 77 },
			rendererVersion: 1,
		},
		// The piece's start: a decoy centred under it (version 3), one overlapping it on a
		// board with lookalikes (version 4), none on a version 4 board without lookalikes or
		// on a version 2 board, one left out when the start is on the real hole, and the
		// overlapping centre clamped to the board.
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...V2_SETTINGS, lookalikeDecoys: 2 },
			placement: { targetX: 191, targetY: 77 },
			rendererVersion: 3,
			start: { x: 60, y: 100 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...V2_SETTINGS, lookalikeDecoys: 0 },
			placement: { targetX: 191, targetY: 77 },
			rendererVersion: 3,
			start: { x: 60, y: 100 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...V2_SETTINGS, lookalikeDecoys: 2 },
			placement: { targetX: 191, targetY: 77 },
			rendererVersion: 4,
			start: { x: 60, y: 100 },
		},
		{
			geometry: { ...DEFAULT_GEOMETRY, pieceSize: 61 },
			settings: { ...V2_SETTINGS, decoyCount: 8, lookalikeDecoys: 4 },
			placement: { targetX: 221, targetY: 77 },
			rendererVersion: 4,
			start: { x: 42.5, y: 150.25 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...V2_SETTINGS, lookalikeDecoys: 0 },
			placement: { targetX: 191, targetY: 77 },
			rendererVersion: 4,
			start: { x: 60, y: 100 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...V2_SETTINGS, lookalikeDecoys: 2 },
			placement: { targetX: 191, targetY: 77 },
			rendererVersion: 2,
			start: { x: 60, y: 100 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...V2_SETTINGS, lookalikeDecoys: 2 },
			placement: { targetX: 191, targetY: 77 },
			rendererVersion: 4,
			start: { x: 195, y: 80 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...V2_SETTINGS, lookalikeDecoys: 1 },
			placement: { targetX: 150, targetY: 100 },
			rendererVersion: 4,
			start: { x: 2, y: 198 },
		},
		{
			geometry: { width: 240, height: 160, notchSize: 30, pieceSize: 64 },
			settings: { ...V2_SETTINGS, decoyCount: 1, lookalikeDecoys: 3 },
			placement: { targetX: 120.5, targetY: 79.5 },
			rendererVersion: 4,
			start: { x: 30, y: 80 },
		},
		{
			geometry: DEFAULT_GEOMETRY,
			settings: { ...V2_SETTINGS, lookalikeDecoys: 2 },
			placement: { targetX: 191, targetY: 77 },
			rendererVersion: 1,
			start: { x: 60, y: 100 },
		},
	];
	let n = 0;
	for (const c of cases) {
		for (let i = 0; i < 4; i++) {
			const backgroundSeed = seedAt(n + 180_000);
			const renderSeed = seedAt(n + 181_000);
			n++;
			const background = generateBackground(
				createPrng(backgroundSeed),
				c.geometry.width,
				c.geometry.height,
			);
			const rendered = renderPuzzleToRgba({
				background,
				placement: c.placement,
				geometry: c.geometry,
				settings: c.settings,
				seed: renderSeed,
				rendererVersion: c.rendererVersion,
				...(c.start && { start: c.start }),
			});
			const starts = [
				{ x: 60, y: 100 },
				{ x: c.placement.targetX, y: c.placement.targetY },
				{ x: -10.5, y: 199.5 },
			].map(({ x, y }) => {
				const board: RgbaImage = {
					data: Buffer.from(rendered.background.data),
					width: rendered.background.width,
					height: rendered.background.height,
				};
				placePiece(board, rendered.piece, x, y);
				return { x, y, board: imageDigest(board) };
			});
			out.push({
				backgroundSeed: hex(backgroundSeed),
				renderSeed: hex(renderSeed),
				...c,
				start: c.start ?? null,
				background: imageDigest(rendered.background),
				piece: imageDigest(rendered.piece),
				pieceSize: rendered.pieceSize,
				starts,
				mask: sha256(pieceMask(rendered.piece)),
			});
		}
	}
	return out;
};

const placementVectors = (): PlacementVector[] => {
	const out: PlacementVector[] = [];
	const cases: [number, number, number, number, number, number][] = [
		[10, 10, 4, 4, 5, 5],
		[4, 4, 4, 4, 2, 2],
		[4, 4, 4, 4, 0, 0],
		[300, 200, 44, 44, 150.5, 99.5],
		[300, 200, 61, 61, -20, 210],
		[300, 200, 61, 61, 400, -400],
		[20, 10, 7, 3, 19.5, 0.5],
		[5, 5, 9, 9, 2.5, 2.5],
	];
	let n = 0;
	for (const [
		boardWidth,
		boardHeight,
		pieceWidth,
		pieceHeight,
		centreX,
		centreY,
	] of cases) {
		const boardSeed = seedAt(n + 190_000);
		const pieceSeed = seedAt(n + 191_000);
		n++;
		const board = randomImage(boardSeed, boardWidth, boardHeight);
		const piece = randomImage(pieceSeed, pieceWidth, pieceHeight);
		placePiece(board, piece, centreX, centreY);
		out.push({
			boardSeed: hex(boardSeed),
			boardWidth,
			boardHeight,
			pieceSeed: hex(pieceSeed),
			pieceWidth,
			pieceHeight,
			centreX,
			centreY,
			board: imageDigest(board),
			mask: sha256(pieceMask(piece)),
		});
	}
	return out;
};

const vectors: Vectors = {
	math: mathVectors(),
	prng: prngVectors(),
	prngErrors: [0, 1, 8, 15].map((seedLength) => ({
		seedLength,
		message: errorMessage(() => createPrng(Buffer.alloc(seedLength))),
	})),
	pickEmptyError: errorMessage(() => createPrng(seedAt(5)).pick<number>([])),
	hslToRgb: hslVectors(),
	contrast: contrastVectors(),
	bestPair: bestPairVectors(),
	coverage: coverageVectors(),
	rimGeometry: rimGeometryVectors(),
	palettes: paletteVectors(),
	shapes: shapeVectors(),
	backgrounds: backgroundVectors(),
	decoys: decoyVectors(),
	decoyPieces: decoyPieceVectors(),
	cuts: cutVectors(),
	renders: renderVectors(),
	trig: trigVectors(),
	presentations: presentationVectors(),
	recessShadows: recessShadowVectors(),
	towardsGrey: towardsGreyVectors(),
	fixedEffects: fixedEffectVectors(),
	sampledEffects: sampledEffectVectors(),
	regrains: regrainVectors(),
	regrainSeeds: regrainSeedVectors(),
	styledDecoys: styledDecoyVectors(),
	styledDecoyPieces: styledDecoyPieceVectors(),
	styledCuts: styledCutVectors(),
	rendererVersion: PUZZLE_RENDERER_VERSION,
	defaultSettings: DEFAULT_RENDER_SETTINGS,
	rendersV2: renderV2Vectors(),
	placements: placementVectors(),
};

writeFileSync(
	fileURLToPath(new URL("./vectors.json", import.meta.url)),
	`${JSON.stringify(vectors, null, "\t")}\n`,
);
