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
	type BehavioralDataPacked,
	type DetectorData,
	type InputBatch,
	legacyCollectors,
} from "@prosopo/types";

const readingOf = (
	detector: DetectorData | undefined,
	key: string,
): number | undefined => {
	const value = detector?.[key];
	return typeof value === "number" ? value : undefined;
};

/**
 * A stored solve's c1–c4. A solve that sent an input batch stores only the
 * batch, so its c1–c4 are worked out from it here, with the readings its
 * detector sent at submit, for code that still reads c1–c4.
 */
export const storedBehaviour = (
	record: {
		behavioralDataPacked?: BehavioralDataPacked;
		input?: InputBatch;
		deviceCapability?: string;
	},
	session?: { d?: DetectorData; dSubmit?: DetectorData },
): BehavioralDataPacked | undefined => {
	if (record.behavioralDataPacked || !record.input) {
		return record.behavioralDataPacked;
	}
	const reading = (key: string): number | undefined =>
		readingOf(session?.dSubmit, key) ?? readingOf(session?.d, key);
	const { collector1, collector2, collector3, collector4 } = legacyCollectors(
		record.input,
		{ p: reading("ci"), n: reading("pf") },
	);
	return {
		c1: collector1,
		c2: collector2,
		c3: collector3,
		c4: collector4,
		d: record.deviceCapability ?? "unknown",
	};
};
