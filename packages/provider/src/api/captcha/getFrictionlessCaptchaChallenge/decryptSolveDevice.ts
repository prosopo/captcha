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

import type { PackedBehavioralData, SolveDeviceSignals } from "@prosopo/types";
import type { BehavioralDataResult } from "../../../tasks/detection/decodeBehavior.js";
import type { FrictionlessManager } from "../../../tasks/frictionless/frictionlessTasks.js";

/** A packed touch stream is `[baseTimestamp, baseX, baseY, ...one entry per event]`. */
const PACKED_TOUCH_HEADER_LENGTH = 3;

const packedTouchEventCount = (c2: unknown[]): number =>
	Math.max(0, c2.length - PACKED_TOUCH_HEADER_LENGTH);

/** The payload arrives either packed (`d`, `c2`) or unpacked (`deviceCapability`, `collector2`). */
type IncomingBehaviour = Partial<BehavioralDataResult> &
	Partial<PackedBehavioralData>;

export const incomingSolveDeviceSignals = (
	behaviour: IncomingBehaviour,
): SolveDeviceSignals => {
	if (Array.isArray(behaviour.c2) || typeof behaviour.d === "string") {
		return {
			...(behaviour.d !== undefined && { deviceCapability: behaviour.d }),
			...(Array.isArray(behaviour.c2) && {
				touchEventCount: packedTouchEventCount(behaviour.c2),
			}),
		};
	}
	return {
		...(behaviour.deviceCapability !== undefined && {
			deviceCapability: behaviour.deviceCapability,
		}),
		...(behaviour.collector2 !== undefined && {
			touchEventCount: behaviour.collector2.length,
		}),
	};
};

/**
 * The device readings the widget gathered before asking for a challenge, so
 * the first challenge can be sized for the device rather than waiting for a
 * solve to report it. Read with the same bundle and format as at submit.
 * Anything that cannot be read leaves the session without readings.
 */
export const decryptIncomingSolveDevice = async (
	manager: Pick<
		FrictionlessManager,
		"resolveBundleByDetectorSession" | "decryptBehavioralData"
	>,
	encrypted: string | undefined,
	detectorSessionId: string | undefined,
): Promise<SolveDeviceSignals | undefined> => {
	if (!encrypted) return undefined;
	const bundle =
		await manager.resolveBundleByDetectorSession(detectorSessionId);
	const decrypted: IncomingBehaviour | null =
		await manager.decryptBehavioralData(encrypted, bundle);
	if (!decrypted) return undefined;
	return incomingSolveDeviceSignals(decrypted);
};
