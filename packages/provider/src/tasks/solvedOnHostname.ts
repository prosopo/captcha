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

import type { RequestHeaders } from "@prosopo/types";
import { hostnameOfUrl } from "@prosopo/util";

// Prefers the page URL the widget reported, since a widget framed on another
// origin sends that frame's Origin. Sessionless captchas have no page URL, so
// they fall back to the Origin of the challenge request.
export const solvedOnHostname = (
	currentUrl: string | undefined,
	headers: RequestHeaders | undefined,
): string | undefined =>
	hostnameOfUrl(currentUrl) ?? hostnameOfUrl(headers?.origin);
