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

import type { ProcaptchaRenderOptions, ProviderRegion } from "@prosopo/types";

const REGIONS: ReadonlyArray<ProviderRegion> = ["eu"];

const isRegion = (value: string): value is ProviderRegion =>
	(REGIONS as ReadonlyArray<string>).includes(value);

/**
 * The region the site holds its captcha traffic to: renderOptions.region,
 * else the element's `data-region`. An unrecognised value is ignored rather
 * than failing the widget, and logged so the site owner can see it.
 */
export const siteRegion = (
	renderOptions: ProcaptchaRenderOptions | undefined,
	element: Element,
): ProviderRegion | undefined => {
	const raw = renderOptions?.region ?? element.getAttribute("data-region");
	if (!raw) return undefined;
	const value = raw.trim().toLowerCase();
	if (isRegion(value)) return value;
	console.error(
		`Unsupported captcha region "${raw}". Supported: ${REGIONS.join(", ")}.`,
	);
	return undefined;
};
