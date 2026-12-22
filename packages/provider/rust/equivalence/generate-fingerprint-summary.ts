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

// Writes fingerprint-summary-vectors.json: summariseFingerprintProof, as the frictionless route
// calls it on the widget's `fingerprintProof`, over proofs built the way the widget builds them,
// each tampered with in the ways a client could, and over text that is not a proof at all.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
	FINGERPRINT_DISCLOSURE_KEYS,
	buildFingerprintProofFromComponents,
} from "../../../fingerprint/src/proof.js";
import { summariseFingerprintProof } from "../../../fingerprint/src/summary.js";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Components = Parameters<typeof buildFingerprintProofFromComponents>[0];

let seed = 0x5eed;
const random = (): number => {
	seed = (seed * 1103515245 + 12345) & 0x7fffffff;
	return seed / 0x7fffffff;
};
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;

const VALUES: Json[] = [
	true,
	false,
	24,
	30,
	8,
	1.5,
	-0,
	0,
	1e21,
	"Europe/London",
	"",
	"a:b|c\\d",
	[["en-GB"], ["en"]],
	[],
	null,
	{ nested: [1, "x"] },
	"bucket-7",
	"ü😀",
];

const components = (keys: readonly string[], errors: number): Components => {
	const out: Record<string, { value: unknown; duration: number } | { error: unknown; duration: number }> = {};
	for (const key of keys) {
		out[key] = random() < errors ? { error: new Error("source threw"), duration: 1 } : { value: pick(VALUES), duration: 1 };
	}
	return out as Components;
};

const realistic = (): Components =>
	({
		colorDepth: { value: 24, duration: 1 },
		cookiesEnabled: { value: true, duration: 1 },
		sessionStorage: { value: true, duration: 1 },
		localStorage: { value: false, duration: 1 },
		timezone: { value: "Europe/London", duration: 1 },
		hardwareConcurrency: { value: 8, duration: 1 },
		languages: { value: [["en-GB"], ["en"]], duration: 1 },
		architecture: { value: 255, duration: 1 },
		deviceBucket: { value: "b-3f2a", duration: 1 },
		canvas: { value: { winding: true, geometry: "data:..." }, duration: 1 },
		fonts: { value: ["Arial", "Helvetica"], duration: 1 },
	}) as unknown as Components;

const inputs: (string | undefined)[] = [undefined, "", "not json", "null", "1", '"text"', "[]", "{}", '{"root":"r"}', '{"root":"r","disclosures":[]}', '{"v":1,"root":"r","disclosures":{}}'];

const proofs: { v: number; root: string; disclosures: Record<string, unknown>[] }[] = [];
proofs.push(buildFingerprintProofFromComponents(realistic(), FINGERPRINT_DISCLOSURE_KEYS));
proofs.push(buildFingerprintProofFromComponents(realistic()));
for (let i = 0; i < 60; i++) {
	const extra = ["canvas", "fonts", "audio", "math", "plugins"].slice(0, Math.floor(random() * 6));
	const keys = [...FINGERPRINT_DISCLOSURE_KEYS.filter(() => random() < 0.8), ...extra];
	if (keys.length === 0) keys.push("timezone");
	const built = buildFingerprintProofFromComponents(components(keys, 0.15), random() < 0.5 ? FINGERPRINT_DISCLOSURE_KEYS : undefined);
	proofs.push(built as unknown as { v: number; root: string; disclosures: Record<string, unknown>[] });
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const tampered: unknown[] = [];
for (const proof of proofs.slice(0, 20)) {
	tampered.push(proof);
	const first = (): Record<string, unknown> => tampered[tampered.length - 1] as Record<string, unknown>;
	const variants: ((p: Record<string, unknown> & { disclosures: Record<string, unknown>[] }) => void)[] = [
		(p) => {
			p.v = 2;
		},
		(p) => {
			p.root = `${p.root}0`;
		},
		(p) => {
			const d = p.disclosures[0];
			if (d) d.value = "forged";
		},
		(p) => {
			const d = p.disclosures[0];
			if (d) d.error = true;
		},
		(p) => {
			const d = p.disclosures[0];
			if (d) d.proof = [];
		},
		(p) => {
			const d = p.disclosures[0];
			if (d) d.proof = "0x";
		},
		(p) => {
			const d = p.disclosures[0];
			if (d) (d.proof as unknown[]).reverse();
		},
		(p) => {
			const d = p.disclosures[0];
			if (d) d.key = 7;
		},
		(p) => {
			p.disclosures.push(null as unknown as Record<string, unknown>);
		},
		(p) => {
			p.disclosures.push(clone(p.disclosures[0] ?? {}));
		},
		(p) => {
			p.disclosures = [...p.disclosures].reverse();
		},
		(p) => {
			const d = p.disclosures[0];
			if (d) d.value = undefined;
		},
		(p) => {
			const d = p.disclosures[0];
			const layers = d?.proof as unknown[][] | undefined;
			if (layers?.[0]) layers[0] = [(layers[0] as string[]).join("")];
		},
	];
	void first;
	for (const variant of variants) {
		const copy = clone(proof) as Record<string, unknown> & { disclosures: Record<string, unknown>[] };
		variant(copy);
		tampered.push(copy);
	}
}

const run = (encoded: string | undefined): Json => {
	try {
		const summary = summariseFingerprintProof(encoded);
		return summary === undefined ? { none: true } : { summary: summary as unknown as Json };
	} catch (err) {
		return { throws: err instanceof Error ? err.name : String(err) };
	}
};

const cases: Json[] = [
	...inputs.map((encoded): Json => ({ encoded: encoded ?? null, ...(run(encoded) as { [key: string]: Json }) })),
	...[...proofs, ...tampered].map((proof): Json => {
		const encoded = JSON.stringify(proof);
		return { encoded, ...(run(encoded) as { [key: string]: Json }) };
	}),
];

const out = fileURLToPath(new URL("./fingerprint-summary-vectors.json", import.meta.url));
writeFileSync(out, `${JSON.stringify({ cases }, null, "\t")}\n`);
console.log(`wrote ${cases.length} cases to ${out}`);
