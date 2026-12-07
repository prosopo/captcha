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
import { solvedOnHostname } from "../../../tasks/solvedOnHostname.js";

describe("solvedOnHostname", () => {
	it("prefers the page the widget reported over the request's Origin", () => {
		expect(
			solvedOnHostname("https://shop.example.com/login", {
				origin: "https://protect.example.com",
			}),
		).toBe("shop.example.com");
	});

	it("falls back to the Origin of the challenge request", () => {
		expect(
			solvedOnHostname(undefined, { origin: "https://shop.example.com" }),
		).toBe("shop.example.com");
	});

	it("is undefined when neither names a host", () => {
		expect(solvedOnHostname(undefined, { origin: "null" })).toBeUndefined();
		expect(solvedOnHostname(undefined, undefined)).toBeUndefined();
	});
});
