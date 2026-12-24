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
import { Address4, Address6 } from "ip-address";

const isIPAddress = (hostname: string): boolean => {
	try {
		new Address4(hostname);
		return true;
	} catch {
		try {
			new Address6(hostname);
			return true;
		} catch {
			return false;
		}
	}
};

const HTTP_SCHEME = /^https?:\/\//i;

/** Trims the URL and prepends `https://` when it has no http(s) scheme, in any case. Empty input stays empty. */
export const prependProtocolToUrl = (url: string): string => {
	const trimmed = url.trim();
	if (!trimmed || HTTP_SCHEME.test(trimmed)) {
		return trimmed;
	}
	return `https://${trimmed}`;
};

/**
 * Removes every trailing `/`, so `${base}/path` cannot produce `//`. A bare
 * scheme such as `https://` is left whole, as those slashes are not a path.
 */
export const stripTrailingSlashes = (url: string): string => {
	if (url.endsWith("://")) return url;
	// A loop rather than /\/+$/, which backtracks quadratically on runs of `/`.
	let stop = url.length;
	while (stop > 0 && url[stop - 1] === "/") stop--;
	return url.slice(0, stop);
};

/**
 * Appends `path` to `base` using the URL constructor. Slashes where they meet are
 * collapsed, and a path on `base` is kept, which `new URL("/x", base)` would drop.
 */
export const joinUrl = (base: string, path: string): string =>
	new URL(path.replace(/^\/+/, ""), `${stripTrailingSlashes(base)}/`).href;

export const getURLProtocol = (url: URL) => {
	if (!isIPAddress(url.hostname)) {
		return "https";
	}

	return "http";
};

export const parseUrl = (domain: string) => {
	//check the url is not an email address
	if (domain.match(/@/)) {
		throw new Error("Invalid domain");
	}

	const bare = domain
		.trim()
		.toLowerCase()
		.replace(HTTP_SCHEME, "")
		.replace(/^www\./, "");
	return new URL(`https://${bare}`);
};

export const validateDomain = (domain: string): boolean => {
	if (domain.length > 253) {
		return false;
	}

	// If there are two or more dots in a row, or if the domain starts or ends with a dot, it's invalid
	if (domain.includes("..") || domain.startsWith(".") || domain.endsWith(".")) {
		return false;
	}

	// https://stackoverflow.com/a/57129472/1178971
	if (
		!domain.match(
			/^\s*(?!.*?_.*?)(?!(?:[\d\w]+?\.)?\-[\w\d\.\-]*?)(?![\w\d]+?\-\.(?:[\d\w\.\-]+?))(?=[\w\d])(?=[\w\d\.\-]*?\.+[\w\d\.\-]*?)(?![\w\d\.\-]{254})(?!(?:\.?[\w\d\-\.]*?[\w\d\-]{64,}\.)+?)[\w\d\.\-]+?(?<![\w\d\-\.]*?\.[\d]+?)(?<=[\w\d\-]{2,})(?<![\w\d\-]{25})(\s*,\s*(?!.*?_.*?)(?!(?:[\d\w]+?\.)?\-[\w\d\.\-]*?)(?![\w\d]+?\-\.(?:[\d\w\.\-]+?))(?=[\w\d])(?=[\w\d\.\-]*?\.+[\w\d\.\-]*?)(?![\w\d\.\-]{254})(?!(?:\.?[\w\d\-\.]*?[\w\d\-]{64,}\.)+?)[\w\d\.\-]+?(?<![\w\d\-\.]*?\.[\d]+?)(?<=[\w\d\-]{2,})(?<![\w\d\-]{25}))*$/,
		)
	) {
		return false;
	}

	try {
		parseUrl(domain);
	} catch (e) {
		return false;
	}

	return true;
};

/**
 * @description Decodes a Google Translate proxy hostname back to the original host.
 * Google Translate proxies a site under `<encoded>.translate.goog`, where the original
 * hostname is encoded by replacing dots with single dashes and dashes with double dashes.
 * For example:
 *   - "prosopo.io"     → "prosopo-io.translate.goog"
 *   - "www.example.com" → "www-example-com.translate.goog"
 *   - "my-site.com"     → "my--site-com.translate.goog"
 * Returns the decoded original hostname, or null if the input is not a translate.goog host.
 */
export const decodeGoogleTranslateHost = (hostname: string): string | null => {
	const suffix = ".translate.goog";
	const host = hostname.toLowerCase().replace(/\.$/, "");
	if (!host.endsWith(suffix)) return null;
	const encoded = host.slice(0, -suffix.length);
	if (!encoded) return null;
	const placeholder = "\x00";
	return encoded
		.replace(/--/g, placeholder)
		.replace(/-/g, ".")
		.replace(new RegExp(placeholder, "g"), "-");
};

export const domainIsLocalhost = (domain: string) => {
	try {
		const url = new URL(`http://${domain}`);
		const host = url.hostname.toLowerCase();
		return (
			host === "localhost" ||
			host.endsWith(".localhost") ||
			host === "127.0.0.1" ||
			host === "::1"
		);
	} catch {
		// If parsing fails, fall back to simple checks
		const lower = domain.toLowerCase();
		return (
			lower === "localhost" ||
			lower === "127.0.0.1" ||
			lower === "::1" ||
			lower === "[::1]"
		);
	}
};

/**
 * @description Validates a domain pattern for site configuration
 * Accepts plain domains like "example.com" as well as simple wildcard patterns:
 * "*"               → allow all
 * "*.example.com"   → any subdomain of example.com (not example.com itself)
 * "*example*"       → glob-style match anywhere within the hostname
 * "localhost"       → allowed
 * This does NOT accept full regex; only '*' is supported as a wildcard.
 */
export const validateDomainPattern = (input: string): boolean => {
	if (!input) return false;
	const domain = input.trim().toLowerCase();
	if (domain === "*") return true;
	if (domain === "localhost") return true;

	// Must only contain hostname characters or '*'
	if (!/^[a-z0-9\-\.*]+(\.[a-z0-9\-\.*]+)*$/.test(domain)) {
		return false;
	}

	// Subdomain wildcard pattern: *.example.com
	if (/^\*\.[^*]+$/.test(domain)) {
		const suffix = domain.slice(2);
		return validateDomain(suffix);
	}

	// General glob pattern like *example* or example* or *example.com
	if (domain.includes("*")) {
		// Ensure at least one non-wildcard character exists
		return /[a-z0-9]/.test(domain.replace(/\*/g, ""));
	}

	return validateDomain(domain);
};

/**
 * @description Builds all suffix candidates for a domain by progressively stripping the leftmost label.
 * For "mail.fakemail.app" this produces:
 *   ["mail.fakemail.app", "fakemail.app"]
 * This allows a single DB entry of "fakemail.app" to match queries for
 * "mail.fakemail.app", "sub.fakemail.app", etc.
 * The final TLD (e.g. "app", "com") is excluded as it would match all domains with that TLD.
 *
 * The input is normalized before processing: trimmed, lowercased, and any trailing dot
 * (FQDN notation) is stripped. Domains containing empty labels (consecutive dots, or a
 * leading dot after normalization) are considered invalid and return an empty array.
 *
 * @param domain The domain to generate suffix candidates for
 * @returns Array of domain suffix candidates, from most specific to least specific (excluding TLD),
 *          or an empty array if the input is empty or contains empty labels.
 */
export const buildDomainSuffixCandidates = (domain: string): string[] => {
	// Normalize: trim whitespace, lowercase, strip a single trailing dot (FQDN notation).
	const normalized = domain.trim().toLowerCase().replace(/\.$/, "");

	if (normalized.length === 0) {
		return [];
	}

	// Reject domains with empty labels (consecutive dots or a leading dot).
	if (normalized.includes("..") || normalized.startsWith(".")) {
		return [];
	}

	const candidates: string[] = [];
	let current = normalized;
	while (current.length > 0) {
		const dotIndex = current.indexOf(".");
		if (dotIndex === -1) {
			// Only the TLD remains – exclude it.
			break;
		}
		candidates.push(current);
		current = current.substring(dotIndex + 1);
	}
	return candidates;
};

/**
 * @description Reduces a page URL to just the page a user is on: scheme +
 * host (+ port) + path. The query string, fragment and any embedded
 * credentials (`user:pass@`) are dropped so we never persist secrets that a
 * site may carry in its URL (tokens, session ids, reset codes, …).
 *
 * Only http(s) pages are accepted; anything else (javascript:, data:,
 * malformed input, etc.) returns undefined so callers can treat it as "not
 * reported". The client already builds this from `origin + pathname`, but the
 * provider re-runs it on whatever arrives over the wire — never trust the
 * client to have stripped the sensitive parts.
 *
 * @param raw The raw URL string reported by the client.
 * @returns The sanitised "origin + path" URL, or undefined when the input is
 *          missing or not a usable http(s) URL.
 */
export const sanitisePageUrl = (
	raw: string | undefined | null,
): string | undefined => {
	if (!raw || typeof raw !== "string") {
		return undefined;
	}

	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return undefined;
	}

	if (url.protocol !== "http:" && url.protocol !== "https:") {
		return undefined;
	}

	// Strip everything that could carry credentials or per-request secrets.
	url.search = "";
	url.hash = "";
	url.username = "";
	url.password = "";

	return url.toString();
};

export const hostnameOfUrl = (
	url: string | undefined | null,
): string | undefined => {
	if (!url) return undefined;
	try {
		return new URL(url).hostname.toLowerCase() || undefined;
	} catch {
		return undefined;
	}
};

/**
 * @description Decides whether a frictionless session came through a Protect
 * deployment — i.e. the widget was served from `protect.<tenant>` and embedded
 * into a page hosted at the same tenant.
 *
 * A site is deemed to be running Protect when the widget iframe's host starts
 * with `protect.` AND the tail (host minus the leading `protect.` label) either
 * equals the top-frame host or the top-frame host is a subdomain of it.
 *
 * Examples (tail = "client.com"):
 *   - top `client.com`         + iframe `protect.client.com` → true
 *   - top `www.client.com`     + iframe `protect.client.com` → true (subdomain)
 *   - top `foo.client.com`     + iframe `protect.client.com` → true (subdomain)
 *   - top `attackerclient.com` + iframe `protect.client.com` → false (no dot
 *     boundary — endsWith is guarded against the "attackerclient.com" case)
 *   - top `client.com`         + iframe `protect.other.com`  → false
 *
 * Returns false when either URL is missing / unparseable, when the iframe host
 * doesn't start with `protect.`, or when the tail collapses to empty / a bare
 * TLD. Deliberately does no PSL / registrable-domain lookup — we don't want a
 * dependency here and the `protect.<tenant>` DNS record is under our control
 * anyway, so an exact suffix check is safe.
 *
 * @param currentUrl The top-frame URL as recorded on the session.
 * @param iframeUrl The widget's own frame URL as recorded on the session.
 * @returns True when the session looks like a Protect deployment.
 */
export const isProtectDeployment = (
	currentUrl: string | undefined | null,
	iframeUrl: string | undefined | null,
): boolean => {
	if (!currentUrl || !iframeUrl) return false;

	let currentHost: string;
	let iframeHost: string;
	try {
		currentHost = new URL(currentUrl).hostname.toLowerCase();
		iframeHost = new URL(iframeUrl).hostname.toLowerCase();
	} catch {
		return false;
	}
	if (!currentHost || !iframeHost) return false;

	const prefix = "protect.";
	if (!iframeHost.startsWith(prefix)) return false;
	const tail = iframeHost.slice(prefix.length);
	// Reject bare TLDs / empty tails: at minimum we need a label + dot + TLD.
	if (!tail || !tail.includes(".")) return false;

	return currentHost === tail || currentHost.endsWith(`.${tail}`);
};

const decodeParamName = (raw: string): string => {
	const spaced = raw.replace(/\+/g, " ");
	try {
		return decodeURIComponent(spaced).toLowerCase();
	} catch {
		return spaced.toLowerCase();
	}
};

const emptyParamValues = (query: string, names: ReadonlySet<string>): string =>
	query
		.split("&")
		.map((pair) => {
			const eq = pair.indexOf("=");
			if (eq === -1) return pair;
			const name = pair.slice(0, eq);
			return names.has(decodeParamName(name)) ? `${name}=` : pair;
		})
		.join("&");

const emptyQueryValues = (
	part: string,
	names: ReadonlySet<string>,
	whenNoQuery: "keep" | "asQuery",
): string => {
	const q = part.indexOf("?");
	if (q === -1) {
		return whenNoQuery === "asQuery" ? emptyParamValues(part, names) : part;
	}
	return `${part.slice(0, q + 1)}${emptyParamValues(part.slice(q + 1), names)}`;
};

/**
 * @description Empties the values of the named query parameters in a URL,
 * keeping each name (`accountId=`). Names match case-insensitively and after
 * percent-decoding. The fragment is treated the same way, whether it holds a
 * query (`#/route?a=1`) or is itself one (`#a=1`). Everything else in the URL
 * is left byte-for-byte as it was.
 */
export const stripUrlParamValues = (
	url: string,
	paramNames: readonly string[] | undefined,
): string => {
	if (!paramNames?.length) return url;
	const names = new Set(paramNames.map((name) => name.toLowerCase()));
	const hash = url.indexOf("#");
	const beforeHash = hash === -1 ? url : url.slice(0, hash);
	const stripped = emptyQueryValues(beforeHash, names, "keep");
	if (hash === -1) return stripped;
	return `${stripped}#${emptyQueryValues(url.slice(hash + 1), names, "asQuery")}`;
};
