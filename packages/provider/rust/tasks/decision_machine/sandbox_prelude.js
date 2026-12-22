// The parts of a node:vm context QuickJS lacks or has extra. Runs once per machine context,
// before the machine, and leaves no name of its own behind.
(function (zoneOffset, fdlibm) {
	"use strict";
	var hide = function (target, name, value) {
		Object.defineProperty(target, name, {
			value: value,
			writable: true,
			enumerable: false,
			configurable: true,
		});
	};

	["DOMException", "InternalError", "atob", "btoa", "performance", "queueMicrotask"].forEach(
		function (name) {
			delete globalThis[name];
		},
	);

	// Math functions computed as V8 computes them (js.rs says which and why).
	Object.keys(fdlibm).forEach(function (name) {
		var native = fdlibm[name];
		Object.defineProperty(native, "name", { value: name, configurable: true });
		Object.defineProperty(native, "length", {
			value: name === "atan2" || name === "hypot" ? 2 : 1,
			configurable: true,
		});
		hide(Math, name, native);
	});

	// A vm context's console reaches only the inspector: every call does nothing.
	var console = {};
	var noop = function () {};
	[
		"debug", "error", "info", "log", "warn", "dir", "dirxml", "table", "trace", "group",
		"groupCollapsed", "groupEnd", "clear", "count", "countReset", "assert", "profile",
		"profileEnd", "time", "timeLog", "timeEnd", "timeStamp", "context",
	].forEach(function (name) {
		console[name] = noop;
	});
	hide(globalThis, "console", console);

	// Intl.DateTimeFormat as far as machines use it: the en-US numeric date and a zone's UTC
	// offset (`timeZoneName: "longOffset"` or `"shortOffset"`), from the IANA database.
	var state = new WeakMap();
	var pad = function (n) {
		return n < 10 ? "0" + n : "" + n;
	};
	var offsetLabel = function (seconds, style) {
		var sign = seconds < 0 ? "-" : "+";
		var abs = Math.abs(seconds);
		var hours = Math.floor(abs / 3600);
		var minutes = Math.floor((abs % 3600) / 60);
		var rest = abs % 60;
		var tail = rest ? ":" + pad(rest) : "";
		if (style === "longOffset") return "GMT" + sign + pad(hours) + ":" + pad(minutes) + tail;
		return "GMT" + sign + hours + (minutes || rest ? ":" + pad(minutes) : "") + tail;
	};
	var DateTimeFormat = function DateTimeFormat(locales, options) {
		if (!(this instanceof DateTimeFormat)) return new DateTimeFormat(locales, options);
		var opts = options === undefined ? {} : Object(options);
		for (var key in opts) {
			if (key !== "timeZone" && key !== "timeZoneName" && opts[key] !== undefined) {
				throw new TypeError("Intl.DateTimeFormat option " + key + " is not supported here");
			}
		}
		var zone = opts.timeZone === undefined ? undefined : String(opts.timeZone);
		var resolved = zoneOffset(zone, 0);
		if (resolved === undefined) throw new RangeError("Invalid time zone specified: " + zone);
		var name = opts.timeZoneName;
		if (name !== undefined) {
			name = String(name);
			if (name !== "longOffset" && name !== "shortOffset") {
				throw new TypeError("Intl.DateTimeFormat timeZoneName " + name + " is not supported here");
			}
		}
		state.set(this, { zone: resolved[0], name: name });
	};
	var internal = function (format) {
		var found = state.get(format);
		if (!found) throw new TypeError("Method called on incompatible receiver " + String(format));
		return found;
	};
	hide(DateTimeFormat.prototype, "formatToParts", function formatToParts(date) {
		var self = internal(this);
		var ms = date === undefined ? Date.now() : Number(date);
		if (!isFinite(ms)) throw new RangeError("Invalid time value");
		var offset = zoneOffset(self.zone, ms)[1];
		var local = new Date(ms + offset * 1000);
		var parts = [
			{ type: "month", value: String(local.getUTCMonth() + 1) },
			{ type: "literal", value: "/" },
			{ type: "day", value: String(local.getUTCDate()) },
			{ type: "literal", value: "/" },
			{ type: "year", value: String(local.getUTCFullYear()) },
		];
		if (self.name !== undefined) {
			parts.push({ type: "literal", value: ", " });
			parts.push({ type: "timeZoneName", value: offsetLabel(offset, self.name) });
		}
		return parts;
	});
	hide(DateTimeFormat.prototype, "format", function format(date) {
		return this.formatToParts(date)
			.map(function (part) {
				return part.value;
			})
			.join("");
	});
	hide(DateTimeFormat.prototype, "resolvedOptions", function resolvedOptions() {
		var self = internal(this);
		var options = {
			locale: "en-US",
			calendar: "gregory",
			numberingSystem: "latn",
			timeZone: self.zone,
			year: "numeric",
			month: "numeric",
			day: "numeric",
		};
		if (self.name !== undefined) options.timeZoneName = self.name;
		return options;
	});
	hide(DateTimeFormat, "supportedLocalesOf", function supportedLocalesOf() {
		return ["en-US"];
	});
	var Intl = {};
	hide(Intl, "DateTimeFormat", DateTimeFormat);
	Object.defineProperty(Intl, Symbol.toStringTag, { value: "Intl", configurable: true });
	hide(globalThis, "Intl", Intl);
});
