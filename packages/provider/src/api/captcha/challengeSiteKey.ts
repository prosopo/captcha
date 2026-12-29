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
import { POW_SEPARATOR } from "@prosopo/types";

/**
 * Whether a provider-minted challenge (`timestamp___user___siteKey___nonce`)
 * names this site key. Only the challenge's site key is covered by the
 * provider signature, so the body's must agree with it before the body's is
 * used to load the site's settings.
 */
export const challengeIssuedToSiteKey = (
	challenge: string,
	siteKey: string,
): boolean => challenge.split(POW_SEPARATOR)[2] === siteKey;
