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

// Mirrors @prosopo/server's local freshness pre-check, which a direct verify
// call would otherwise skip.
// Wider than the shared CLOCK_SKEW_LEEWAY_SECONDS (5s) on purpose: it drops to that
// value once a fleet clock-drift alert exists, so a drifting host is seen before
// tokens start failing. That alert does not exist yet.
export const CAPTCHA_TOKEN_FUTURE_SKEW_MS = 30_000;

export const isRecent = (timestamp: number, timeoutMs: number): boolean => {
	const age = Date.now() - timestamp;
	return age >= -CAPTCHA_TOKEN_FUTURE_SKEW_MS && age < timeoutMs;
};
