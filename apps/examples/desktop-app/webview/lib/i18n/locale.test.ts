// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import {
	APP_LOCALE_CHANGE_EVENT,
	APP_LOCALE_STORAGE_KEY,
	DEFAULT_APP_LOCALE,
	isAppLocale,
	LOCALE_LABELS,
	readStoredAppLocale,
	setStoredAppLocale,
	subscribeToAppLocale,
} from "./locale";
import { interpolate, translate } from "./messages";

afterEach(() => {
	window.localStorage.clear();
	document.documentElement.removeAttribute("lang");
});

describe("app locale", () => {
	it("defaults invalid and missing preferences to en", () => {
		expect(readStoredAppLocale()).toBe(DEFAULT_APP_LOCALE);
		expect(isAppLocale("en")).toBe(true);
		expect(isAppLocale("zh-CN")).toBe(true);
		expect(isAppLocale("fr")).toBe(false);
		expect(isAppLocale(42)).toBe(false);

		window.localStorage.setItem(APP_LOCALE_STORAGE_KEY, "klingon");
		expect(readStoredAppLocale()).toBe(DEFAULT_APP_LOCALE);
	});

	it("persists and applies the selected locale", () => {
		expect(setStoredAppLocale("zh-CN")).toBe("zh-CN");
		expect(window.localStorage.getItem(APP_LOCALE_STORAGE_KEY)).toBe("zh-CN");
		expect(document.documentElement.lang).toBe("zh-CN");
		expect(readStoredAppLocale()).toBe("zh-CN");
	});

	it("notifies subscribers on change and stops after unsubscribe", () => {
		const onChange = vi.fn();
		const unsubscribe = subscribeToAppLocale(onChange);
		setStoredAppLocale("zh-CN");
		expect(onChange).toHaveBeenCalledWith("zh-CN");
		unsubscribe();
		setStoredAppLocale("en");
		expect(onChange).toHaveBeenCalledTimes(1);
	});

	it("labels every locale in its native script", () => {
		expect(LOCALE_LABELS.en).toBe("English");
		expect(LOCALE_LABELS["zh-CN"]).toBe("简体中文");
	});

	it("ignores foreign custom events", () => {
		const onChange = vi.fn();
		const unsubscribe = subscribeToAppLocale(onChange);
		window.dispatchEvent(
			new CustomEvent(APP_LOCALE_CHANGE_EVENT, { detail: "de" }),
		);
		expect(onChange).not.toHaveBeenCalled();
		unsubscribe();
	});
});

describe("translate", () => {
	it("resolves keys per locale", () => {
		expect(translate("en", "settings.language")).toBe("Language");
		expect(translate("zh-CN", "settings.language")).toBe("语言");
	});

	it("falls back to the key for unknown messages", () => {
		expect(
			translate("en", "does.not.exist" as Parameters<typeof translate>[1]),
		).toBe("does.not.exist");
	});

	it("interpolates params and keeps unknown placeholders", () => {
		expect(
			interpolate("Hello {name}, you have {count} items", {
				name: "Cline",
				count: 3,
			}),
		).toBe("Hello Cline, you have 3 items");
		expect(interpolate("{missing} stays", { other: 1 })).toBe(
			"{missing} stays",
		);
	});

	it("applies params through translate as well", () => {
		// No dictionary key uses placeholders yet; verify params on a
		// placeholder-free key pass through untouched.
		expect(translate("en", "settings.title", { unused: 1 })).toBe("Settings");
		expect(translate("zh-CN", "settings.title")).toBe("设置");
	});
});
