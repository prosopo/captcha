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

import { getPair } from "@prosopo/keyring";
import type { KeyringPair } from "@prosopo/types";

// Deriving an sr25519 pair costs 5-14ms and a busy site sends the same secret
// on every request. Bounded because the key is whatever the caller sends.
const MAX_CACHED_PAIRS = 256;
const pairsBySecret = new Map<string, KeyringPair>();

const pairForSecret = (secret: string): KeyringPair => {
	const cached = pairsBySecret.get(secret);
	if (cached) {
		pairsBySecret.delete(secret);
		pairsBySecret.set(secret, cached);
		return cached;
	}
	const pair = getPair(secret);
	pairsBySecret.set(secret, pair);
	if (pairsBySecret.size > MAX_CACHED_PAIRS) {
		const leastRecentlyUsed = pairsBySecret.keys().next().value;
		if (leastRecentlyUsed !== undefined) {
			pairsBySecret.delete(leastRecentlyUsed);
		}
	}
	return pair;
};

export const isKeySecret = (secret: string): boolean => {
	try {
		pairForSecret(secret);
		return true;
	} catch {
		return false;
	}
};

// Some sites were issued their account's `//1` derivation as the secret while
// their site key is the account's root address; the hosted siteverify accepts
// either, so this does too.
const LEGACY_DERIVATION_SUFFIX = "//1";

export const pairForSiteKey = (
	secret: string,
	siteKey: string,
): KeyringPair | undefined => {
	try {
		const pair = pairForSecret(secret);
		if (pair.address === siteKey) return pair;
		if (!secret.endsWith(LEGACY_DERIVATION_SUFFIX)) return undefined;
		const rootPair = pairForSecret(
			secret.slice(0, -LEGACY_DERIVATION_SUFFIX.length),
		);
		return rootPair.address === siteKey ? rootPair : undefined;
	} catch {
		return undefined;
	}
};
