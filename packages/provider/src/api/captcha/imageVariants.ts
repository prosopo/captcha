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

export const MAX_IMAGE_VARIANTS = 64;

/** Dataset images are square, and this many pixels a side. */
export const DEFAULT_IMAGE_VARIANT_SOURCE_PX = 250;

const MAX_CROP_FRACTION = 0.06;
const MAX_TONE_SHIFT = 8;
const MIN_QUALITY = 80;
const QUALITY_STEPS = 13;

/**
 * The image-processing query string for variant `index`. A variant is a
 * function of its index alone, so every provider asks the CDN for the same
 * few variants of an image and each one is cached once.
 */
export const imageVariantTransform = (
	index: number,
	sourcePx: number,
): string => {
	const bytes = createHash("sha256")
		.update(`prosopo-image-variant:${index}`)
		.digest();
	const byte = (position: number): number => bytes[position] ?? 0;
	const maxCropPx = Math.floor(sourcePx * MAX_CROP_FRACTION);
	const left = byte(0) % (maxCropPx + 1);
	const top = byte(1) % (maxCropPx + 1);
	const right = byte(2) % (maxCropPx + 1);
	const bottom = byte(3) % (maxCropPx + 1);
	const tone = (position: number): number =>
		(byte(position) % (2 * MAX_TONE_SHIFT + 1)) - MAX_TONE_SHIFT;
	return [
		`crop=${sourcePx - left - right},${sourcePx - top - bottom},${left},${top}`,
		`brightness=${tone(4)}`,
		`contrast=${tone(5)}`,
		`quality=${MIN_QUALITY + (byte(6) % QUALITY_STEPS)}`,
	].join("&");
};
