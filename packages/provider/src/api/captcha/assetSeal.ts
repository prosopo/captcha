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

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import {
	IV_BYTES,
	type SealVersion,
	type SealedPayload,
	additionalData,
	decodeEnvelope,
	decodePayload,
	encodeEnvelope,
	encodePayload,
	isSafeAssetPath,
	isSafeAssetTransform,
	sealVersionFor,
} from "./assetSealFormat.js";

const CIPHER = "aes-256-gcm";
const TAG_BYTES = 16;

// Stated to node rather than left to the default, so the tag length is enforced
// by the cipher itself. GCM will otherwise accept a truncated tag — down to 4
// bytes — and a shorter tag is proportionally easier to forge. Nothing here can
// currently pass one, since `unsealAssetPath` rejects anything not longer than
// the tag and always slices exactly `TAG_BYTES` off the end, but this is the
// sealing format for a public repository: the invariant belongs where it cannot
// be lost to a later edit somewhere else in the file.
const GCM_OPTIONS = { authTagLength: TAG_BYTES } as const;

export interface SealAssetPathParams {
	readonly path: string;
	readonly key: Uint8Array;
	readonly keyId: number;
	readonly expiresAtSeconds: number;
	/** Image-processing query string for the edge to apply. Omitted, the blob is sealed in the version 1 format. */
	readonly transform?: string;
}

export const sealAssetPath = (params: SealAssetPathParams): string => {
	if (!isSafeAssetPath(params.path)) {
		throw new Error(`Refusing to seal an unusable asset path: ${params.path}`);
	}
	if (
		undefined !== params.transform &&
		!isSafeAssetTransform(params.transform)
	) {
		throw new Error(
			`Refusing to seal an unusable asset transform: ${params.transform}`,
		);
	}
	const payload: SealedPayload = {
		expiresAtSeconds: params.expiresAtSeconds,
		path: params.path,
		...(undefined !== params.transform && { transform: params.transform }),
	};
	const version = sealVersionFor(payload);
	const iv = randomBytes(IV_BYTES);
	const cipher = createCipheriv(CIPHER, params.key, iv, GCM_OPTIONS);
	cipher.setAAD(additionalData(version, params.keyId));
	const ciphertext = Buffer.concat([
		cipher.update(encodePayload(payload)),
		cipher.final(),
	]);
	return encodeEnvelope({
		version,
		keyId: params.keyId,
		iv: new Uint8Array(iv),
		sealed: new Uint8Array(Buffer.concat([ciphertext, cipher.getAuthTag()])),
	});
};

export interface UnsealAssetPathParams {
	readonly blob: string;
	readonly keys: ReadonlyMap<number, Uint8Array>;
	readonly nowSeconds: number;
	readonly requiredPathPrefix?: string;
}

export const unsealAssetPath = (
	params: UnsealAssetPathParams,
): string | undefined => unsealAsset(params)?.path;

export const unsealAsset = (
	params: UnsealAssetPathParams,
): SealedPayload | undefined => {
	const envelope = decodeEnvelope(params.blob);
	if (!envelope) {
		return undefined;
	}
	const key = params.keys.get(envelope.keyId);
	if (!key || envelope.sealed.length <= TAG_BYTES) {
		return undefined;
	}

	const payload = open(
		envelope.sealed,
		envelope.iv,
		key,
		envelope.version,
		envelope.keyId,
	);
	if (!payload || payload.expiresAtSeconds <= params.nowSeconds) {
		return undefined;
	}
	if (!isSafeAssetPath(payload.path, params.requiredPathPrefix)) {
		return undefined;
	}
	return undefined === payload.transform ||
		isSafeAssetTransform(payload.transform)
		? payload
		: undefined;
};

const open = (
	sealed: Uint8Array,
	iv: Uint8Array,
	key: Uint8Array,
	version: SealVersion,
	keyId: number,
): SealedPayload | undefined => {
	try {
		const decipher = createDecipheriv(CIPHER, key, iv, GCM_OPTIONS);
		decipher.setAAD(additionalData(version, keyId));
		decipher.setAuthTag(sealed.subarray(sealed.length - TAG_BYTES));
		const plaintext = Buffer.concat([
			decipher.update(sealed.subarray(0, sealed.length - TAG_BYTES)),
			decipher.final(),
		]);
		return decodePayload(new Uint8Array(plaintext), version);
	} catch {
		return undefined;
	}
};
