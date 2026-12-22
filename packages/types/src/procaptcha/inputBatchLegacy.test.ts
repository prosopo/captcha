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

import { describe, expect, it } from "vitest";
import { legacyCollectors } from "./inputBatchLegacy.js";

describe("legacyCollectors", () => {
	it("puts the challenge-input reading on the latest press and the panel field beside it", () => {
		const { collector1, collector3 } = legacyCollectors(
			{
				v: 2,
				movements: [
					{ x: 1, y: 1, t: 1, dx: [1], dy: [1], dt: [5], pk: 0, sr: 0 },
				],
				events: [
					{ x: 2, y: 2, t: 10, e: "mousedown0", b: 0 },
					{ x: 2, y: 2, t: 20, e: "mouseup0", b: 0 },
				],
			},
			{ p: 7, n: 3 },
		);
		expect(collector1.some((point) => "p" in point)).toBe(false);
		expect(collector3[1]).toMatchObject({ p: 7, n: 3, eventType: "mouseup" });
		expect("p" in (collector3[0] as object)).toBe(false);
	});

	it("keeps no more than the old trackers kept", () => {
		const dx = Array.from({ length: 128 }, () => 1);
		const movements = Array.from({ length: 10 }, (_, i) => ({
			x: 0,
			y: 0,
			t: i * 1000,
			dx,
			dy: dx,
			dt: dx,
			pk: 0,
			sr: 0,
		}));
		expect(
			legacyCollectors({ v: 2, movements, events: [] }).collector1,
		).toHaveLength(1000);
	});
});
