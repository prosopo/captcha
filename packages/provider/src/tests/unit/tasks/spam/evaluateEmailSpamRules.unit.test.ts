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

import type { Logger } from "@prosopo/logger";
import type { IEmailSpamRules } from "@prosopo/types";
import { describe, expect, it, vi } from "vitest";
import {
	evaluateEmailSpamRules,
	normaliseEmailForMatching,
	normaliseGmailAddress,
} from "../../../../tasks/spam/evaluateEmailSpamRules.js";

const baseRules = (
	overrides: Partial<IEmailSpamRules> = {},
): IEmailSpamRules => ({
	enabled: true,
	maxLocalPartDots: undefined,
	normaliseGmail: false,
	useDefaultPatterns: false,
	customRegexBlocklist: [],
	...overrides,
});

describe("evaluateEmailSpamRules", () => {
	it("returns not-spam when rules are undefined", () => {
		expect(evaluateEmailSpamRules("user@example.com", undefined)).toEqual({
			isSpam: false,
		});
	});

	it("returns not-spam when rules disabled", () => {
		const result = evaluateEmailSpamRules(
			"user@example.com",
			baseRules({ enabled: false, maxLocalPartDots: 0 }),
		);
		expect(result).toEqual({ isSpam: false });
	});

	it("returns not-spam when email is missing", () => {
		expect(evaluateEmailSpamRules(undefined, baseRules())).toEqual({
			isSpam: false,
		});
	});

	it("flags malformed emails", () => {
		const result = evaluateEmailSpamRules("not-an-email", baseRules());
		expect(result).toEqual({ isSpam: true, reason: "EMAIL_INVALID" });
	});

	it("rejects local parts with too many dots", () => {
		const result = evaluateEmailSpamRules(
			"b.u.eltame.ki.a@gmail.com",
			baseRules({ maxLocalPartDots: 2 }),
		);
		expect(result).toEqual({ isSpam: true, reason: "EMAIL_TOO_MANY_DOTS" });
	});

	it("allows local parts under the dot threshold", () => {
		const result = evaluateEmailSpamRules(
			"first.last@example.com",
			baseRules({ maxLocalPartDots: 2 }),
		);
		expect(result).toEqual({ isSpam: false });
	});

	it("matches the default many-dots pattern", () => {
		const result = evaluateEmailSpamRules(
			"r.s.s.l.l.mcl@gmail.com",
			baseRules({ useDefaultPatterns: true }),
		);
		expect(result.isSpam).toBe(true);
		if (result.isSpam) {
			expect(result.reason).toBe("EMAIL_MATCHED_DEFAULT_PATTERN");
		}
	});

	it("matches the default gmail random plus tag pattern", () => {
		const result = evaluateEmailSpamRules(
			"meredithgeronimo241+vkd38uoukd5@gmail.com",
			baseRules({ useDefaultPatterns: true }),
		);
		expect(result.isSpam).toBe(true);
		if (result.isSpam) {
			expect(result.reason).toBe("EMAIL_MATCHED_DEFAULT_PATTERN");
			expect(result.pattern).toBe("gmail-random-plus-tag");
		}
	});

	it("does not match default patterns for benign emails", () => {
		const result = evaluateEmailSpamRules(
			"alice@prosopo.io",
			baseRules({ useDefaultPatterns: true }),
		);
		expect(result).toEqual({ isSpam: false });
	});

	it("matches a custom regex against the raw address", () => {
		const result = evaluateEmailSpamRules(
			"someone@disposable.tld",
			baseRules({ customRegexBlocklist: ["@disposable\\.tld$"] }),
		);
		expect(result.isSpam).toBe(true);
		if (result.isSpam) {
			expect(result.reason).toBe("EMAIL_MATCHED_CUSTOM_PATTERN");
			expect(result.pattern).toBe("@disposable\\.tld$");
		}
	});

	it("ignores invalid custom regex without throwing", () => {
		const result = evaluateEmailSpamRules(
			"alice@example.com",
			baseRules({ customRegexBlocklist: ["[invalid("] }),
		);
		expect(result).toEqual({ isSpam: false });
	});

	it("runs a nested-quantifier pattern on a long address without backtracking", () => {
		const email = `${"a".repeat(300)}!@example.com`;
		const started = performance.now();
		const result = evaluateEmailSpamRules(
			email,
			baseRules({ customRegexBlocklist: ["^([a-z]+)+$", "^(a|aa)+@"] }),
		);
		expect(result).toEqual({ isSpam: false });
		expect(performance.now() - started).toBeLessThan(250);
	});

	it("still matches case-insensitively", () => {
		const result = evaluateEmailSpamRules(
			"Someone@Disposable.TLD",
			baseRules({ customRegexBlocklist: ["@DISPOSABLE\\.tld$"] }),
		);
		expect(result.isSpam).toBe(true);
	});

	it("keeps the case of escaped character classes", () => {
		expect(
			evaluateEmailSpamRules(
				"abc@example.com",
				baseRules({ customRegexBlocklist: ["^\\D+@"] }),
			).isSpam,
		).toBe(true);
		expect(
			evaluateEmailSpamRules(
				"123@example.com",
				baseRules({ customRegexBlocklist: ["^\\D+@"] }),
			).isSpam,
		).toBe(false);
	});

	it("ignores a pattern the linear-time engine cannot run, with a warning", () => {
		const warn = vi.fn();
		const logger = { warn } as unknown as Logger;
		const result = evaluateEmailSpamRules(
			"aa@example.com",
			baseRules({ customRegexBlocklist: ["^(a)\\1@"] }),
			logger,
		);
		expect(result).toEqual({ isSpam: false });
		expect(warn).toHaveBeenCalledTimes(1);
	});

	it("matches custom regex against normalised gmail address when enabled", () => {
		// Without normalisation the dotted variant would not match the simple regex.
		const result = evaluateEmailSpamRules(
			"a.l.i.c.e@gmail.com",
			baseRules({
				normaliseGmail: true,
				customRegexBlocklist: ["^alice@gmail\\.com$"],
			}),
		);
		expect(result.isSpam).toBe(true);
		if (result.isSpam) {
			expect(result.reason).toBe("EMAIL_MATCHED_CUSTOM_PATTERN");
		}
	});
});

describe("normaliseGmailAddress", () => {
	it("strips dots and +tag from gmail addresses", () => {
		expect(normaliseGmailAddress("a.l.i.c.e+promo@gmail.com")).toBe(
			"alice@gmail.com",
		);
	});

	it("treats googlemail.com as gmail.com", () => {
		expect(normaliseGmailAddress("alice@googlemail.com")).toBe(
			"alice@gmail.com",
		);
	});

	it("leaves non-gmail addresses untouched (apart from case)", () => {
		expect(normaliseGmailAddress("Bob@Example.COM")).toBe("bob@example.com");
	});

	it("returns the original string when it can't be parsed", () => {
		expect(normaliseGmailAddress("not-an-email")).toBe("not-an-email");
	});
});

describe("normaliseEmailForMatching", () => {
	it("strips dots and +tag for gmail", () => {
		expect(normaliseEmailForMatching("a.l.i.c.e+promo@gmail.com")).toBe(
			"alice@gmail.com",
		);
	});

	it("treats b.l.a.h@gmail.com and blah@gmail.com as equivalent", () => {
		// Explicit lock-in of the gmail dot-collapse equivalence class
		// (both variants delivered to the same mailbox at Google).
		const dotted = normaliseEmailForMatching("b.l.a.h@gmail.com");
		const plain = normaliseEmailForMatching("blah@gmail.com");
		expect(dotted).toBe("blah@gmail.com");
		expect(plain).toBe("blah@gmail.com");
		expect(dotted).toBe(plain);
	});

	it("treats b.l.a.h@gmail.com and BLAH+newsletter@GoogleMail.com as equivalent", () => {
		// Full evasion pattern: mixed dot/+tag/googlemail/casing all
		// resolve to a single count-key.
		const scrambled = normaliseEmailForMatching(
			"BLAH+newsletter@GoogleMail.com",
		);
		const dotted = normaliseEmailForMatching("b.l.a.h@gmail.com");
		expect(scrambled).toBe("blah@gmail.com");
		expect(scrambled).toBe(dotted);
	});

	it("collapses googlemail into gmail", () => {
		expect(normaliseEmailForMatching("alice+tag@googlemail.com")).toBe(
			"alice@gmail.com",
		);
	});

	it("strips +tag but keeps dots for non-gmail", () => {
		expect(normaliseEmailForMatching("A.L.i.c.E+news@example.com")).toBe(
			"a.l.i.c.e@example.com",
		);
	});

	it("lowercases and trims", () => {
		expect(normaliseEmailForMatching("  BOB@Example.COM  ")).toBe(
			"bob@example.com",
		);
	});

	it("does not collapse into '' when the local part starts with '+'", () => {
		expect(normaliseEmailForMatching("+abc@example.com")).toBe(
			"+abc@example.com",
		);
	});

	it("does not collapse gmail into '@gmail.com' when the local part is all dots", () => {
		// Contrived, but the guard exists so rotating pure-dot local parts
		// can't all map to a single empty-local bucket.
		expect(normaliseEmailForMatching("....@gmail.com")).toBe("....@gmail.com");
	});

	it("returns trimmed lowercase input when it can't be parsed", () => {
		expect(normaliseEmailForMatching("not-an-email")).toBe("not-an-email");
	});
});
