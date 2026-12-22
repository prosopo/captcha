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

import type { BehavioralDataPacked, InputBatch } from "@prosopo/types";
import { describe, expect, it } from "vitest";
import { solveDeviceSignals } from "../../../utils/devicePlatform.js";
import { storedBehaviour } from "../../../utils/storedBehaviour.js";

const batch: InputBatch = {
	v: 2,
	movements: [
		{ x: 10, y: 20, t: 100, dx: [5], dy: [5], dt: [16], pk: 0, sr: 0 },
	],
	events: [
		{ x: 15, y: 25, t: 120, e: "touchstart", tc: 1, pt: 1 },
		{ x: 15, y: 25, t: 130, e: "mousedown0", b: 0 },
		{ x: 15, y: 25, t: 180, e: "mouseup0", b: 0 },
	],
};

describe("storedBehaviour", () => {
	it("returns stored c1–c4 as they are", () => {
		const stored: BehavioralDataPacked = {
			c1: [],
			c2: [],
			c3: [],
			d: "desktop",
		};
		expect(
			storedBehaviour({ behavioralDataPacked: stored, input: batch }),
		).toBe(stored);
	});

	it("works c1–c4 out from a stored batch, with the readings sent at submit", () => {
		const behaviour = storedBehaviour(
			{ input: batch, deviceCapability: "mobile" },
			{ d: { ci: 1 }, dSubmit: { ci: 7 } },
		);
		expect(behaviour?.d).toBe("mobile");
		expect(behaviour?.c1).toHaveLength(2);
		expect(behaviour?.c2).toHaveLength(1);
		expect(behaviour?.c3).toEqual([
			expect.objectContaining({ eventType: "mousedown", timestamp: 130 }),
			expect.objectContaining({ eventType: "mouseup", timestamp: 180, p: 7 }),
		]);
		expect(solveDeviceSignals(behaviour)).toEqual({
			deviceCapability: "mobile",
			touchEventCount: 1,
		});
	});

	it("has nothing for a solve that stored neither", () => {
		expect(storedBehaviour({})).toBeUndefined();
	});
});
