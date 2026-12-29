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

import { randomInt } from "node:crypto";
import type { Asset, AssetsResolver } from "@prosopo/types";
import { parseInteger } from "@prosopo/util";
import { sealAssetPath } from "./assetSeal.js";
import { parseSealKeys } from "./assetSealFormat.js";
import {
	DEFAULT_IMAGE_VARIANT_SOURCE_PX,
	MAX_IMAGE_VARIANTS,
	imageVariantTransform,
} from "./imageVariants.js";

export const DEFAULT_ASSET_SEAL_TTL_SECONDS = 300;

export const DEFAULT_ASSET_SEAL_URL_PREFIX = "s";

export interface SealedAssetsResolverOptions {
	readonly key: Uint8Array;
	readonly keyId: number;
	readonly ttlSeconds?: number;
	readonly urlPrefix?: string;
	readonly now?: () => number;
	/** How many variants of each image to serve. 0 seals plain paths, which an edge script without transform support can still open. */
	readonly variants?: number;
	readonly variantSourcePx?: number;
	readonly pickVariant?: (count: number) => number;
}

export class SealedAssetsResolver implements AssetsResolver {
	private readonly key: Uint8Array;
	private readonly keyId: number;
	private readonly ttlSeconds: number;
	private readonly urlPrefix: string;
	private readonly now: () => number;
	private readonly variants: number;
	private readonly variantSourcePx: number;
	private readonly pickVariant: (count: number) => number;

	constructor(options: SealedAssetsResolverOptions) {
		this.key = options.key;
		this.keyId = options.keyId;
		this.ttlSeconds = options.ttlSeconds ?? DEFAULT_ASSET_SEAL_TTL_SECONDS;
		this.urlPrefix = options.urlPrefix ?? DEFAULT_ASSET_SEAL_URL_PREFIX;
		this.now = options.now ?? (() => Date.now());
		this.variants = options.variants ?? 0;
		this.variantSourcePx =
			options.variantSourcePx ?? DEFAULT_IMAGE_VARIANT_SOURCE_PX;
		this.pickVariant = options.pickVariant ?? randomInt;
		if (
			!Number.isInteger(this.variants) ||
			this.variants < 0 ||
			this.variants > MAX_IMAGE_VARIANTS
		) {
			throw new Error(
				`Image variants must be an integer in [0, ${MAX_IMAGE_VARIANTS}]`,
			);
		}
	}

	resolveAsset(assetURI: string): Asset {
		const url = this.toUrl(assetURI);

		if (!url) {
			return { URI: assetURI, getURL: (): string => assetURI };
		}

		if (url.search !== "") {
			throw new Error(
				`Cannot seal an asset URL that has a query string: ${assetURI}`,
			);
		}

		const blob = sealAssetPath({
			path: url.pathname,
			key: this.key,
			keyId: this.keyId,
			expiresAtSeconds: Math.floor(this.now() / 1000) + this.ttlSeconds,
			...(this.variants > 0 && {
				transform: imageVariantTransform(
					this.pickVariant(this.variants),
					this.variantSourcePx,
				),
			}),
		});

		const sealed = `${url.origin}/${this.urlPrefix}/${blob}${extensionOf(url.pathname)}`;

		return { URI: assetURI, getURL: (): string => sealed };
	}

	private toUrl(assetURI: string): URL | undefined {
		try {
			const url = new URL(assetURI);
			return url.protocol === "http:" || url.protocol === "https:"
				? url
				: undefined;
		} catch {
			return undefined;
		}
	}
}

const extensionOf = (pathname: string): string => {
	const lastDot = pathname.lastIndexOf(".");
	const lastSlash = pathname.lastIndexOf("/");
	if (lastDot <= lastSlash + 1) {
		return "";
	}
	const extension = pathname.slice(lastDot);
	return /^\.[a-zA-Z0-9]{1,8}$/.test(extension) ? extension : "";
};

export function getSealedAssetsResolver(): AssetsResolver | undefined {
	const spec = process.env.PROSOPO_ASSET_SEAL_KEYS;
	if (!spec) {
		return undefined;
	}

	const keys = parseSealKeys(spec);
	const keyId = activeKeyId(keys);
	const key = keys.get(keyId);
	if (!key) {
		throw new Error(
			`PROSOPO_ASSET_SEAL_ACTIVE_KEY_ID ${keyId} is not in PROSOPO_ASSET_SEAL_KEYS`,
		);
	}

	const ttlSeconds = parseInteger(process.env.PROSOPO_ASSET_SEAL_TTL_SECONDS, {
		min: 1,
	}).unwrapOr(DEFAULT_ASSET_SEAL_TTL_SECONDS);

	const variants = parseInteger(process.env.PROSOPO_ASSET_SEAL_VARIANTS, {
		min: 0,
		max: MAX_IMAGE_VARIANTS,
	}).unwrapOr(0);
	const variantSourcePx = parseInteger(
		process.env.PROSOPO_ASSET_SEAL_VARIANT_SOURCE_PX,
		{ min: 1 },
	).unwrapOr(DEFAULT_IMAGE_VARIANT_SOURCE_PX);

	return new SealedAssetsResolver({
		key,
		keyId,
		ttlSeconds,
		variants,
		variantSourcePx,
		urlPrefix:
			process.env.PROSOPO_ASSET_SEAL_URL_PREFIX ||
			DEFAULT_ASSET_SEAL_URL_PREFIX,
	});
}

const activeKeyId = (keys: ReadonlyMap<number, Uint8Array>): number => {
	const configured = process.env.PROSOPO_ASSET_SEAL_ACTIVE_KEY_ID;
	if (configured) {
		const parsed = Number.parseInt(configured, 10);
		if (!Number.isInteger(parsed)) {
			throw new Error("PROSOPO_ASSET_SEAL_ACTIVE_KEY_ID must be an integer");
		}
		return parsed;
	}
	return Math.max(...keys.keys());
};
