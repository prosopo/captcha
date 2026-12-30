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

import { z } from "zod";

// Where the widget's detector failed to start, when the frictionless request
// arrives without a token. Without it a site whose page stops the detector
// loading looks the same as a client that skipped it on purpose.
export enum DetectorLoadStage {
	// The assign request failed or timed out.
	assign = "assign",
	// The provider answered without a bundle.
	noBundle = "noBundle",
	// The bundle arrived but the page would not run it.
	import = "import",
}

export const DETECTOR_LOAD_ERROR_MAX_LENGTH = 160;
export const DETECTOR_LOAD_MAX_CSP_DIRECTIVES = 4;
const CSP_DIRECTIVE_MAX_LENGTH = 32;

export const DetectorLoadFailureSchema = z.object({
	stage: z.nativeEnum(DetectorLoadStage),
	error: z.string().max(DETECTOR_LOAD_ERROR_MAX_LENGTH).optional(),
	// The CSP directives the page reported violating while the bundle loaded.
	cspDirectives: z
		.array(z.string().max(CSP_DIRECTIVE_MAX_LENGTH))
		.max(DETECTOR_LOAD_MAX_CSP_DIRECTIVES)
		.optional(),
});

export type DetectorLoadFailure = z.infer<typeof DetectorLoadFailureSchema>;
