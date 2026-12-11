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

import { build } from "vite";
import { expect, it } from "vitest";

it("emits the CommonJS entry advertised by @prosopo/icon-order-assets/browser", async () => {
	const result = await build({
		configFile: "vite.cjs.config.ts",
		build: { write: false },
	});
	const outputs = Array.isArray(result) ? result : [result];
	const filenames = outputs.flatMap((output) =>
		"output" in output ? output.output.map((file) => file.fileName) : [],
	);

	expect(filenames).toContain("browser.cjs");
});
