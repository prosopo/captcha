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

import type { CallbackError } from "@prosopo/locale";
import { ApiParams } from "@prosopo/types";
import type { ProcaptchaRenderOptions, ProcaptchaToken } from "@prosopo/types";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	EXPIRED_NOTICE_FALLBACK,
	FAILED_NOTICE_FALLBACK,
	getDefaultCallbacks,
	setUserCallbacks,
} from "../callbacks/defaultCallbacks.js";

const callbackError = (message: string): CallbackError =>
	Object.assign(new Error(message), {
		code: "UNEXPECTED",
		errorId: "UNEXPECTED:TEST-1",
	});

describe("callbacks/defaultCallbacks", () => {
	beforeEach(() => {
		document.body.innerHTML = "";
		vi.clearAllMocks();
	});

	describe("getDefaultCallbacks", () => {
		it("should return default callbacks object", () => {
			const callbacks = getDefaultCallbacks();

			expect(callbacks).toHaveProperty("onHuman");
			expect(callbacks).toHaveProperty("onChallengeExpired");
			expect(callbacks).toHaveProperty("onExtensionNotFound");
			expect(callbacks).toHaveProperty("onExpired");
			expect(callbacks).toHaveProperty("onError");
			expect(callbacks).toHaveProperty("onClose");
			expect(callbacks).toHaveProperty("onOpen");
			expect(callbacks).toHaveProperty("onFailed");
			expect(callbacks).toHaveProperty("onReset");
			expect(callbacks).toHaveProperty("onReload");

			expect(typeof callbacks.onHuman).toBe("function");
			expect(typeof callbacks.onChallengeExpired).toBe("function");
			expect(typeof callbacks.onError).toBe("function");
		});

		it("onHuman should add hidden input to form with token", () => {
			const form = document.createElement("form");
			const widget = document.createElement("div");
			form.appendChild(widget);
			document.body.appendChild(form);

			const callbacks = getDefaultCallbacks(widget);
			const token = "test-token-123" as ProcaptchaToken;

			callbacks.onHuman(token);

			const inputs = form.querySelectorAll(
				`input[name="${ApiParams.procaptchaResponse}"]`,
			);
			expect(inputs.length).toBe(1);
			expect((inputs[0] as HTMLInputElement).value).toBe(token);
			expect((inputs[0] as HTMLInputElement).type).toBe("hidden");
		});

		it("onHuman should store the token in the widget element when there is no parent form", () => {
			const widget: HTMLDivElement = document.createElement("div");
			document.body.appendChild(widget);
			const consoleErrorSpy = vi
				.spyOn(console, "error")
				.mockImplementation(() => {});

			const callbacks = getDefaultCallbacks(widget);
			callbacks.onHuman("test-token-123" as ProcaptchaToken);

			const inputs: NodeListOf<HTMLInputElement> = widget.querySelectorAll(
				`input[name="${ApiParams.procaptchaResponse}"]`,
			);
			expect(inputs.length).toBe(1);
			expect(inputs[0]?.value).toBe("test-token-123");
			expect(inputs[0]?.type).toBe("hidden");
			expect(consoleErrorSpy).not.toHaveBeenCalled();

			consoleErrorSpy.mockRestore();
		});

		it("onHuman should replace the previous token in a widget element with no parent form", () => {
			const widget: HTMLDivElement = document.createElement("div");
			document.body.appendChild(widget);

			const callbacks = getDefaultCallbacks(widget);
			callbacks.onHuman("first-token" as ProcaptchaToken);
			callbacks.onHuman("second-token" as ProcaptchaToken);

			const inputs: NodeListOf<HTMLInputElement> = widget.querySelectorAll(
				`input[name="${ApiParams.procaptchaResponse}"]`,
			);
			expect(inputs.length).toBe(1);
			expect(inputs[0]?.value).toBe("second-token");
		});

		it("onChallengeExpired should remove procaptcha response", () => {
			const input = document.createElement("input");
			input.name = ApiParams.procaptchaResponse;
			document.body.appendChild(input);

			const callbacks = getDefaultCallbacks();
			callbacks.onChallengeExpired();

			expect(
				document.getElementsByName(ApiParams.procaptchaResponse).length,
			).toBe(0);
		});

		it("onExpired should remove procaptcha response", () => {
			const input = document.createElement("input");
			input.name = ApiParams.procaptchaResponse;
			document.body.appendChild(input);

			const callbacks = getDefaultCallbacks();
			callbacks.onExpired();

			expect(
				document.getElementsByName(ApiParams.procaptchaResponse).length,
			).toBe(0);
		});

		it("onError should remove procaptcha response and log error", () => {
			const input = document.createElement("input");
			input.name = ApiParams.procaptchaResponse;
			document.body.appendChild(input);

			const consoleErrorSpy = vi
				.spyOn(console, "error")
				.mockImplementation(() => {});
			const callbacks = getDefaultCallbacks();
			const error = callbackError("Test error");

			callbacks.onError(error);

			expect(
				document.getElementsByName(ApiParams.procaptchaResponse).length,
			).toBe(0);
			expect(consoleErrorSpy).toHaveBeenCalledWith(error);

			consoleErrorSpy.mockRestore();
		});

		it("onFailed does not block the page with alert()", () => {
			const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
			const callbacks = getDefaultCallbacks(document.createElement("div"));

			callbacks.onFailed();

			expect(alertSpy).not.toHaveBeenCalled();
			alertSpy.mockRestore();
		});

		it("onFailed shows a translated notice in the widget that screen readers announce", () => {
			const widget = document.createElement("div");
			const translate = vi.fn((): string => "Vous avez échoué");
			const callbacks = getDefaultCallbacks(widget, translate);

			callbacks.onFailed();

			const notice = widget.querySelector('[role="alert"]');
			expect(notice?.textContent).toBe("Vous avez échoué");
		});

		it("onFailed falls back to English when no translation is available", () => {
			const widget = document.createElement("div");
			const callbacks = getDefaultCallbacks(widget, () => undefined);

			callbacks.onFailed();

			expect(widget.querySelector('[role="alert"]')?.textContent).toBe(
				FAILED_NOTICE_FALLBACK,
			);
		});

		it("onFailed replaces rather than stacks notices, and a solve clears it", () => {
			const form = document.createElement("form");
			const widget = document.createElement("div");
			form.appendChild(widget);
			const callbacks = getDefaultCallbacks(widget);

			callbacks.onFailed();
			callbacks.onFailed();
			expect(widget.querySelectorAll('[role="alert"]')).toHaveLength(1);

			callbacks.onHuman("token");
			expect(widget.querySelector('[role="alert"]')).toBeNull();
		});

		it("onFailed puts the notice beside an invisible-mode button, not in its label", () => {
			const parent = document.createElement("div");
			const button = document.createElement("button");
			button.textContent = "Sign up";
			parent.appendChild(button);
			const callbacks = getDefaultCallbacks(button);

			callbacks.onFailed();

			expect(button.textContent).toBe("Sign up");
			expect(button.nextElementSibling?.getAttribute("role")).toBe("alert");
		});

		it("onChallengeExpired tells the user the open challenge timed out", () => {
			const widget = document.createElement("div");
			const callbacks = getDefaultCallbacks(
				widget,
				(): string => "failed",
				(): string => "Temps écoulé",
			);

			callbacks.onChallengeExpired();

			expect(widget.querySelector('[role="alert"]')?.textContent).toBe(
				"Temps écoulé",
			);
		});

		it("onChallengeExpired falls back to English and a solve clears it", () => {
			const form = document.createElement("form");
			const widget = document.createElement("div");
			form.appendChild(widget);
			const callbacks = getDefaultCallbacks(widget);

			callbacks.onChallengeExpired();
			expect(widget.querySelector('[role="alert"]')?.textContent).toBe(
				EXPIRED_NOTICE_FALLBACK,
			);

			callbacks.onHuman("token");
			expect(widget.querySelector('[role="alert"]')).toBeNull();
		});

		it("onReset should remove procaptcha response", () => {
			const input = document.createElement("input");
			input.name = ApiParams.procaptchaResponse;
			document.body.appendChild(input);

			const callbacks = getDefaultCallbacks();
			callbacks.onReset();

			expect(
				document.getElementsByName(ApiParams.procaptchaResponse).length,
			).toBe(0);
		});
	});

	describe("widgets in separate forms", () => {
		const widgetInForm = (): { form: HTMLFormElement; widget: HTMLElement } => {
			const form = document.createElement("form");
			const widget = document.createElement("div");
			form.appendChild(widget);
			document.body.appendChild(form);
			return { form, widget };
		};

		const tokenIn = (form: HTMLFormElement): string | undefined =>
			form.querySelector<HTMLInputElement>(
				`input[name="${ApiParams.procaptchaResponse}"]`,
			)?.value;

		it("solving one widget keeps the other widget's token", () => {
			const login = widgetInForm();
			const signup = widgetInForm();

			getDefaultCallbacks(login.widget).onHuman("login-token");
			getDefaultCallbacks(signup.widget).onHuman("signup-token");

			expect(tokenIn(login.form)).toBe("login-token");
			expect(tokenIn(signup.form)).toBe("signup-token");
		});

		it.each(["onExpired", "onChallengeExpired", "onReset"] as const)(
			"%s clears only its own widget's token",
			(event) => {
				const login = widgetInForm();
				const signup = widgetInForm();
				getDefaultCallbacks(login.widget).onHuman("login-token");
				getDefaultCallbacks(signup.widget).onHuman("signup-token");

				getDefaultCallbacks(signup.widget)[event]();

				expect(tokenIn(login.form)).toBe("login-token");
				expect(tokenIn(signup.form)).toBeUndefined();
			},
		);

		it("onError clears only its own widget's token", () => {
			const login = widgetInForm();
			const signup = widgetInForm();
			getDefaultCallbacks(login.widget).onHuman("login-token");
			getDefaultCallbacks(signup.widget).onHuman("signup-token");
			vi.spyOn(console, "error").mockImplementation(() => undefined);

			getDefaultCallbacks(signup.widget).onError(callbackError("boom"));

			expect(tokenIn(login.form)).toBe("login-token");
			expect(tokenIn(signup.form)).toBeUndefined();
		});

		it("a user expired-callback clears only its own widget's token", () => {
			const login = widgetInForm();
			const signup = widgetInForm();
			const expired = vi.fn<() => void>();
			const signupCallbacks = getDefaultCallbacks(signup.widget);
			setUserCallbacks(
				{ siteKey: "key", "expired-callback": expired },
				signupCallbacks,
				signup.widget,
			);
			getDefaultCallbacks(login.widget).onHuman("login-token");
			signupCallbacks.onHuman("signup-token");

			signupCallbacks.onExpired();

			expect(expired).toHaveBeenCalledTimes(1);
			expect(tokenIn(login.form)).toBe("login-token");
			expect(tokenIn(signup.form)).toBeUndefined();
		});

		it("leaves a same-named field outside any widget's form alone", () => {
			const siteField = document.createElement("input");
			siteField.name = ApiParams.procaptchaResponse;
			siteField.value = "site-owned";
			document.body.appendChild(siteField);
			const signup = widgetInForm();

			getDefaultCallbacks(signup.widget).onHuman("signup-token");

			expect(siteField.isConnected).toBe(true);
		});
	});

	describe("setUserCallbacks", () => {
		it("should wrap user callback for onHuman", () => {
			const form = document.createElement("form");
			const widget = document.createElement("div");
			form.appendChild(widget);
			document.body.appendChild(form);

			const userCallback = vi.fn();
			const renderOptions: Partial<ProcaptchaRenderOptions> = {
				callback: userCallback,
			};

			const callbacks = getDefaultCallbacks(widget);
			setUserCallbacks(
				renderOptions as ProcaptchaRenderOptions,
				callbacks,
				widget,
			);

			const token = "test-token" as ProcaptchaToken;
			callbacks.onHuman(token);

			expect(userCallback).toHaveBeenCalledWith(token);
			// Also verify that default behavior (adding to form) still happens
			const inputs = form.querySelectorAll(
				`input[name="${ApiParams.procaptchaResponse}"]`,
			);
			expect(inputs.length).toBeGreaterThan(0);
		});

		it("should use data attribute callback over renderOptions", () => {
			const form = document.createElement("form");
			const widget = document.createElement("div");
			form.appendChild(widget);
			document.body.appendChild(form);

			const dataCallback = vi.fn();
			const renderCallback = vi.fn();

			// biome-ignore lint/suspicious/noExplicitAny: Test setup
			(window as any).dataCallbackFn = dataCallback;
			widget.setAttribute("data-callback", "dataCallbackFn");

			const renderOptions: Partial<ProcaptchaRenderOptions> = {
				callback: renderCallback,
			};

			const callbacks = getDefaultCallbacks(widget);
			setUserCallbacks(
				renderOptions as ProcaptchaRenderOptions,
				callbacks,
				widget,
			);

			const token = "test-token" as ProcaptchaToken;
			callbacks.onHuman(token);

			expect(dataCallback).toHaveBeenCalledWith(token);
			expect(renderCallback).not.toHaveBeenCalled();

			// biome-ignore lint/suspicious/noExplicitAny: Test cleanup
			(window as any).dataCallbackFn = undefined;
		});

		it("should handle string callback name in renderOptions", () => {
			const form = document.createElement("form");
			const widget = document.createElement("div");
			form.appendChild(widget);
			document.body.appendChild(form);

			const namedCallback = vi.fn();
			// biome-ignore lint/suspicious/noExplicitAny: Test setup
			(window as any).myCallback = namedCallback;

			const renderOptions: Partial<ProcaptchaRenderOptions> = {
				// biome-ignore lint/suspicious/noExplicitAny: Test string callback
				callback: "myCallback" as any,
			};

			const callbacks = getDefaultCallbacks(widget);
			setUserCallbacks(
				renderOptions as ProcaptchaRenderOptions,
				callbacks,
				widget,
			);

			const token = "test-token" as ProcaptchaToken;
			callbacks.onHuman(token);

			expect(namedCallback).toHaveBeenCalledWith(token);

			// biome-ignore lint/suspicious/noExplicitAny: Test cleanup
			(window as any).myCallback = undefined;
		});

		it("should set expired callback from renderOptions", () => {
			const widget = document.createElement("div");
			const expiredCallback = vi.fn();

			const renderOptions: Partial<ProcaptchaRenderOptions> = {
				"expired-callback": expiredCallback,
			};

			const callbacks = getDefaultCallbacks(widget);
			setUserCallbacks(
				renderOptions as ProcaptchaRenderOptions,
				callbacks,
				widget,
			);

			callbacks.onExpired();

			expect(expiredCallback).toHaveBeenCalled();
		});

		it("should set error callback from renderOptions", () => {
			const widget = document.createElement("div");
			const errorCallback = vi.fn();

			const renderOptions: Partial<ProcaptchaRenderOptions> = {
				"error-callback": errorCallback,
			};

			const callbacks = getDefaultCallbacks(widget);
			setUserCallbacks(
				renderOptions as ProcaptchaRenderOptions,
				callbacks,
				widget,
			);

			const error = callbackError("Test error");
			callbacks.onError(error);

			expect(errorCallback).toHaveBeenCalledWith(error);
		});

		it("should set failed callback from renderOptions", () => {
			const widget = document.createElement("div");
			const failedCallback = vi.fn();

			const renderOptions: Partial<ProcaptchaRenderOptions> = {
				"failed-callback": failedCallback,
			};

			const callbacks = getDefaultCallbacks(widget);
			setUserCallbacks(
				renderOptions as ProcaptchaRenderOptions,
				callbacks,
				widget,
			);

			callbacks.onFailed();

			expect(failedCallback).toHaveBeenCalled();
		});

		it("should set reset callback from renderOptions", () => {
			const widget = document.createElement("div");
			const resetCallback = vi.fn();

			const renderOptions: Partial<ProcaptchaRenderOptions> = {
				"reset-callback": resetCallback,
			};

			const callbacks = getDefaultCallbacks(widget);
			setUserCallbacks(
				renderOptions as ProcaptchaRenderOptions,
				callbacks,
				widget,
			);

			callbacks.onReset();

			expect(resetCallback).toHaveBeenCalled();
		});

		it("should handle undefined renderOptions gracefully", () => {
			const widget = document.createElement("div");
			const callbacks = getDefaultCallbacks(widget);

			expect(() =>
				setUserCallbacks(undefined, callbacks, widget),
			).not.toThrow();
		});

		it("should set open and close callbacks", () => {
			const widget = document.createElement("div");
			const openCallback = vi.fn();
			const closeCallback = vi.fn();

			const renderOptions: Partial<ProcaptchaRenderOptions> = {
				"open-callback": openCallback,
				"close-callback": closeCallback,
			};

			const callbacks = getDefaultCallbacks(widget);
			setUserCallbacks(
				renderOptions as ProcaptchaRenderOptions,
				callbacks,
				widget,
			);

			callbacks.onOpen();
			callbacks.onClose();

			expect(openCallback).toHaveBeenCalled();
			expect(closeCallback).toHaveBeenCalled();
		});
	});
});
