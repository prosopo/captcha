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
import {
	buildDomainSuffixCandidates,
	decodeGoogleTranslateHost,
	hostnameOfUrl,
	isProtectDeployment,
	joinUrl,
	parseUrl,
	prependProtocolToUrl,
	sanitisePageUrl,
	stripTrailingSlashes,
	stripUrlParamValues,
	validateDomain,
} from "../url.js";

describe("prependProtocolToUrl", () => {
	it.each([
		["domain.com", "https://domain.com"],
		["www.domain.com", "https://www.domain.com"],
		["https://domain.com", "https://domain.com"],
		["http://www.domain.com/", "http://www.domain.com/"],
		["HTTPS://WWW.Domain.COM", "HTTPS://WWW.Domain.COM"],
		["  domain.com  ", "https://domain.com"],
		["httpbin.org", "https://httpbin.org"],
		["", ""],
		["   ", ""],
	])("turns %j into %j", (input: string, expected: string) => {
		expect(prependProtocolToUrl(input)).toBe(expected);
	});
});

describe("parseUrl", () => {
	it.each([
		"domain.com",
		"www.domain.com",
		"https://domain.com",
		"http://www.domain.com/",
		"https://domain.com/some/path",
		"Domain.COM",
		"HTTPS://WWW.Domain.COM",
		"  domain.com  ",
		"\thttps://www.domain.com/\n",
	])("reads %j as domain.com", (input: string) => {
		expect(parseUrl(input).hostname).toBe("domain.com");
	});

	it("keeps a subdomain other than www", () => {
		expect(parseUrl("https://App.Domain.com/login").hostname).toBe(
			"app.domain.com",
		);
	});

	it("reads a host that begins with http", () => {
		expect(parseUrl("httpbin.org").hostname).toBe("httpbin.org");
	});

	it("rejects an email address", () => {
		expect(() => parseUrl("someone@domain.com")).toThrow();
	});
});

describe("url", () => {
	it("validates valid domains", () => {
		const domains = [
			"google.com",
			"www.google.com",
			"www.google.co.uk",
			"www.google.co",
			"google.co",
			"google.co.uk",
			"www.google.com.au",
			"prosopo.io",
			"averylongdomainnamethatnobodywouldeverremember.com",
		];
		domains.map((domain) => {
			expect(validateDomain(domain)).to.equal(true);
		});
	});
	it("does not validate an email address", () => {
		expect(validateDomain("blah@gmail.com")).to.equal(false);
	});
	it("does not validate a domain ending in a dot", () => {
		expect(validateDomain("google.")).to.equal(false);
	});
	it("does not validate a domain containing an @", () => {
		expect(validateDomain("goo@gle")).to.equal(false);
	});
	it("does not validate a domain with a leading dot", () => {
		expect(validateDomain(".google.com")).to.equal(false);
	});
	it("validates a very long domain name", () => {
		// 253 characters is the maximum length of full domain name, including dots: e.g. www.example.com = 15 characters.
		//
		// 63 characters in the maximum length of a "label" (part of domain name separated by dot). Labels for www.example.com are com, example and www.
		expect(
			validateDomain(
				`${"a".repeat(62)}.${"a".repeat(62)}.${"a".repeat(62)}.${"a".repeat(61)}.co`,
			),
		).to.equal(true);
	});
	it("does not validate a domain name that is too long", () => {
		expect(
			validateDomain(
				`${"a".repeat(62)}.${"a".repeat(62)}.${"a".repeat(62)}.${"a".repeat(62)}.co`,
			),
		).to.equal(false);
	});
	it("does not validate a domain containing consecutive dots", () => {
		expect(validateDomain("google..com")).to.equal(false);
	});
	it("does not validate a domain with a trailing dot", () => {
		expect(validateDomain("google.com.")).to.equal(false);
	});
});

describe("buildDomainSuffixCandidates", () => {
	it("should return all suffix candidates for a multi-level domain, excluding the TLD", () => {
		const result = buildDomainSuffixCandidates("mail.fakemail.app");
		expect(result).toEqual(["mail.fakemail.app", "fakemail.app"]);
	});

	it("should return a single element for a two-level domain", () => {
		const result = buildDomainSuffixCandidates("fakemail.app");
		expect(result).toEqual(["fakemail.app"]);
	});

	it("should return an empty array for a domain without dots (TLD only)", () => {
		const result = buildDomainSuffixCandidates("localhost");
		expect(result).toEqual([]);
	});

	it("should return an empty array for an empty string", () => {
		const result = buildDomainSuffixCandidates("");
		expect(result).toEqual([]);
	});

	it("should handle deep subdomains correctly, excluding the TLD", () => {
		const result = buildDomainSuffixCandidates("a.b.c.d.example.com");
		expect(result).toEqual([
			"a.b.c.d.example.com",
			"b.c.d.example.com",
			"c.d.example.com",
			"d.example.com",
			"example.com",
		]);
	});

	it("should return an empty array for a domain with consecutive dots (empty label)", () => {
		const result = buildDomainSuffixCandidates("test..domain");
		expect(result).toEqual([]);
	});

	it("should strip a trailing dot (FQDN notation) and return valid candidates", () => {
		const result = buildDomainSuffixCandidates("example.com.");
		expect(result).toEqual(["example.com"]);
	});

	it("should return an empty array for a domain starting with a dot (empty label)", () => {
		const result = buildDomainSuffixCandidates(".example.com");
		expect(result).toEqual([]);
	});

	it("should normalize to lowercase", () => {
		const result = buildDomainSuffixCandidates("Mail.FakeMail.App");
		expect(result).toEqual(["mail.fakemail.app", "fakemail.app"]);
	});

	it("should trim surrounding whitespace before processing", () => {
		const result = buildDomainSuffixCandidates("  example.com  ");
		expect(result).toEqual(["example.com"]);
	});

	it("should return candidates in order from most specific to least specific", () => {
		const result = buildDomainSuffixCandidates("sub.domain.tld");
		expect(result[0]).toBe("sub.domain.tld");
		expect(result[result.length - 1]).toBe("domain.tld");
	});
});

describe("decodeGoogleTranslateHost", () => {
	it("decodes a simple two-label domain", () => {
		expect(decodeGoogleTranslateHost("prosopo-io.translate.goog")).toBe(
			"prosopo.io",
		);
	});

	it("decodes a domain with subdomains", () => {
		expect(decodeGoogleTranslateHost("www-example-com.translate.goog")).toBe(
			"www.example.com",
		);
	});

	it("decodes a domain containing a dash (double-dash encoding)", () => {
		expect(decodeGoogleTranslateHost("my--site-com.translate.goog")).toBe(
			"my-site.com",
		);
	});

	it("decodes a domain with mixed dashes and subdomains", () => {
		expect(decodeGoogleTranslateHost("foo-my--site-co-uk.translate.goog")).toBe(
			"foo.my-site.co.uk",
		);
	});

	it("is case-insensitive on the suffix", () => {
		expect(decodeGoogleTranslateHost("Prosopo-IO.Translate.Goog")).toBe(
			"prosopo.io",
		);
	});

	it("ignores a trailing dot on the FQDN", () => {
		expect(decodeGoogleTranslateHost("prosopo-io.translate.goog.")).toBe(
			"prosopo.io",
		);
	});

	it("returns null for non-translate.goog hosts", () => {
		expect(decodeGoogleTranslateHost("prosopo.io")).toBeNull();
		expect(decodeGoogleTranslateHost("translate.google.com")).toBeNull();
		expect(decodeGoogleTranslateHost("translate.goog")).toBeNull();
	});

	it("returns null for an empty encoded subdomain", () => {
		expect(decodeGoogleTranslateHost(".translate.goog")).toBeNull();
	});
});

describe("hostnameOfUrl", () => {
	it("returns the lower-cased host without port or path", () => {
		expect(hostnameOfUrl("https://Shop.Example.com:8443/checkout")).toBe(
			"shop.example.com",
		);
	});

	it.each<[string, string | undefined | null]>([
		["undefined", undefined],
		["null", null],
		["empty", ""],
		["not a URL", "not a url"],
	])("returns undefined for %s", (_name: string, url) => {
		expect(hostnameOfUrl(url)).toBeUndefined();
	});
});

describe("sanitisePageUrl", () => {
	it("keeps scheme, host, port and path", () => {
		expect(sanitisePageUrl("https://example.com/checkout/step-2")).toBe(
			"https://example.com/checkout/step-2",
		);
		expect(sanitisePageUrl("http://example.com:8080/a/b")).toBe(
			"http://example.com:8080/a/b",
		);
	});

	it("strips the query string and fragment", () => {
		expect(
			sanitisePageUrl("https://example.com/reset?token=secret#section"),
		).toBe("https://example.com/reset");
	});

	it("strips embedded credentials", () => {
		expect(sanitisePageUrl("https://user:pass@example.com/account")).toBe(
			"https://example.com/account",
		);
	});

	it("rejects non-http(s) schemes", () => {
		expect(sanitisePageUrl("javascript:alert(1)")).toBeUndefined();
		expect(sanitisePageUrl("data:text/html,<h1>x</h1>")).toBeUndefined();
		expect(sanitisePageUrl("ftp://example.com/file")).toBeUndefined();
	});

	it("returns undefined for missing or malformed input", () => {
		expect(sanitisePageUrl(undefined)).toBeUndefined();
		expect(sanitisePageUrl(null)).toBeUndefined();
		expect(sanitisePageUrl("")).toBeUndefined();
		expect(sanitisePageUrl("not a url")).toBeUndefined();
		expect(sanitisePageUrl("/relative/path")).toBeUndefined();
	});
});

describe("isProtectDeployment", () => {
	it("returns true when the iframe is on protect.<tenant> and the top frame is on the tenant", () => {
		expect(
			isProtectDeployment(
				"https://client.com/",
				"https://protect.client.com/widget",
			),
		).toBe(true);
	});

	it("returns true when the top frame is a subdomain of the tenant", () => {
		expect(
			isProtectDeployment(
				"https://www.client.com/",
				"https://protect.client.com/widget",
			),
		).toBe(true);
		expect(
			isProtectDeployment(
				"https://foo.client.com/",
				"https://protect.client.com/widget",
			),
		).toBe(true);
	});

	it("is case-insensitive on host", () => {
		expect(
			isProtectDeployment(
				"https://CLIENT.com/",
				"https://Protect.Client.COM/widget",
			),
		).toBe(true);
	});

	it("rejects hosts that share a suffix without a dot boundary", () => {
		expect(
			isProtectDeployment(
				"https://attackerclient.com/",
				"https://protect.client.com/widget",
			),
		).toBe(false);
	});

	it("rejects mismatched tenants", () => {
		expect(
			isProtectDeployment(
				"https://client.com/",
				"https://protect.other.com/widget",
			),
		).toBe(false);
	});

	it("rejects iframes not served from protect.<something>", () => {
		expect(
			isProtectDeployment("https://client.com/", "https://widget.client.com/"),
		).toBe(false);
		expect(
			isProtectDeployment("https://client.com/", "https://client.com/widget"),
		).toBe(false);
	});

	it("rejects a bare protect. prefix with no tail", () => {
		// URL parser will normally reject these; guard both defensively.
		expect(
			isProtectDeployment("https://client.com/", "https://protect./widget"),
		).toBe(false);
	});

	it("returns false when either URL is missing or unparseable", () => {
		expect(isProtectDeployment(undefined, "https://protect.client.com/")).toBe(
			false,
		);
		expect(isProtectDeployment("https://client.com/", undefined)).toBe(false);
		expect(isProtectDeployment(null, null)).toBe(false);
		expect(
			isProtectDeployment("not a url", "https://protect.client.com/"),
		).toBe(false);
	});
});

describe("stripTrailingSlashes", () => {
	it.each([
		["https://a.io/", "https://a.io"],
		["https://a.io///", "https://a.io"],
		["https://a.io/x", "https://a.io/x"],
		["https://", "https://"],
		["", ""],
	])("%s -> %s", (input: string, expected: string) => {
		expect(stripTrailingSlashes(input)).toBe(expected);
	});

	it("handles a long run of slashes in linear time", () => {
		const input = `a${"/".repeat(100_000)}b${"/".repeat(100_000)}`;
		const start = performance.now();
		expect(stripTrailingSlashes(input)).toBe(`a${"/".repeat(100_000)}b`);
		expect(performance.now() - start).toBeLessThan(100);
	});
});

describe("joinUrl", () => {
	it.each([
		["https://a.io", "x", "https://a.io/x"],
		["https://a.io/", "/x", "https://a.io/x"],
		["https://a.io//", "//x", "https://a.io/x"],
		["https://a.io/dev/", "/x/y/", "https://a.io/dev/x/y/"],
		["https://a.io/dev", "x?q=1", "https://a.io/dev/x?q=1"],
		["https://a.io", "", "https://a.io/"],
	])("%s + %s", (base: string, path: string, expected: string) => {
		expect(joinUrl(base, path)).toBe(expected);
	});

	it("throws on a base that is not absolute", () => {
		expect(() => joinUrl("a.io", "x")).toThrow();
	});
});

describe("stripUrlParamValues", () => {
	const names: string[] = ["accountId", "email"];

	it.each<[string, string]>([
		[
			"https://example.com/a?accountId=123&page=2",
			"https://example.com/a?accountId=&page=2",
		],
		[
			"https://example.com/a?ACCOUNTID=123&Email=x%40y.com",
			"https://example.com/a?ACCOUNTID=&Email=",
		],
		[
			"https://example.com/a?accountId=1&accountId=2&q=a+b",
			"https://example.com/a?accountId=&accountId=&q=a+b",
		],
		[
			"https://example.com/a?account%49d=123&e%6Dail=z",
			"https://example.com/a?account%49d=&e%6Dail=",
		],
		[
			"https://example.com/a?page=1#/route?email=x%40y.com&tab=2",
			"https://example.com/a?page=1#/route?email=&tab=2",
		],
		[
			"https://example.com/a#accountId=123&tab=2",
			"https://example.com/a#accountId=&tab=2",
		],
		["https://example.com/a#section", "https://example.com/a#section"],
		[
			"https://example.com/a?accountIdx=1&xaccountId=2&accountId",
			"https://example.com/a?accountIdx=1&xaccountId=2&accountId",
		],
		[
			"https://example.com/a?bad=%E0%A4%A&accountId=%E0%A4%A",
			"https://example.com/a?bad=%E0%A4%A&accountId=",
		],
		["https://example.com/a", "https://example.com/a"],
	])("strips %s", (input: string, expected: string) => {
		expect(stripUrlParamValues(input, names)).toBe(expected);
	});

	it.each<[string[] | undefined]>([[[]], [undefined]])(
		"leaves the URL alone when no names are given (%j)",
		(none: string[] | undefined) => {
			const url = "https://example.com/a?accountId=123#email=x";
			expect(stripUrlParamValues(url, none)).toBe(url);
		},
	);

	it("matches configured names case-insensitively", () => {
		expect(
			stripUrlParamValues("https://example.com/?accountid=1", ["AccountID"]),
		).toBe("https://example.com/?accountid=");
	});
});
