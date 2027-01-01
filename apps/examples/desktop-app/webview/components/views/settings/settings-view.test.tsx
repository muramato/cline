// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	APP_FONT_SIZE_STORAGE_KEY,
	applyAppZoomAction,
} from "@/lib/app-font-size";
import {
	APP_LOCALE_CHANGE_EVENT,
	APP_LOCALE_STORAGE_KEY,
	LocaleProvider,
} from "@/lib/i18n";
import { SettingsView } from "./settings-view";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@/lib/desktop-client", () => ({
	desktopClient: { invoke },
	isTauriAvailable: vi.fn(() => false),
	openExternalUrl: vi.fn(),
}));

let container: HTMLDivElement;
let root: Root;

class ResizeObserverStub {
	disconnect() {}
	observe() {}
	unobserve() {}
}

beforeEach(() => {
	Object.assign(globalThis, {
		IS_REACT_ACT_ENVIRONMENT: true,
		ResizeObserver: ResizeObserverStub,
	});
	if (typeof window.localStorage.clear !== "function") {
		Object.defineProperty(window, "localStorage", {
			configurable: true,
			value: window.sessionStorage,
		});
	}
	window.localStorage.clear();
	document.documentElement.style.removeProperty("font-size");
	delete document.documentElement.dataset.clineFontSize;
	invoke.mockReset();
	invoke.mockImplementation(async (command: string) => {
		if (command === "get_hub_status") {
			return { url: "ws://127.0.0.1:1234", clients: [], events: [] };
		}
		return { telemetryOptOut: false, autoUpdateEnabled: true };
	});
	container = document.createElement("div");
	document.body.appendChild(container);
	root = createRoot(container);
});

afterEach(async () => {
	await act(async () => root.unmount());
	container.remove();
});

describe("SettingsView font size", () => {
	it("loads the saved size and updates it from the General settings controls", async () => {
		window.localStorage.setItem(APP_FONT_SIZE_STORAGE_KEY, "17");

		await act(async () => {
			root.render(
				<LocaleProvider>
					<SettingsView
						onExportDiagnostics={vi.fn()}
						onNavigateSection={vi.fn()}
						section="General"
					/>
				</LocaleProvider>,
			);
		});

		const slider = container.querySelector<HTMLElement>(
			'[role="slider"][aria-label="Font size"]',
		);
		const increaseButton = container.querySelector<HTMLButtonElement>(
			'button[aria-label="Increase font size"]',
		);
		expect(slider?.getAttribute("aria-valuenow")).toBe("17");
		expect(increaseButton).not.toBeNull();
		expect(increaseButton?.disabled).toBe(false);
		expect(container.textContent).toContain("17px");

		await act(async () => {
			increaseButton?.click();
		});

		expect(window.localStorage.getItem(APP_FONT_SIZE_STORAGE_KEY)).toBe("18");
		expect(document.documentElement.style.fontSize).toBe("18px");
		const updatedSlider = container.querySelector<HTMLElement>(
			'[role="slider"][aria-label="Font size"]',
		);
		expect(updatedSlider).toBe(slider);
		expect(updatedSlider?.getAttribute("aria-valuenow")).toBe("18");

		await act(async () => {
			updatedSlider?.focus();
			updatedSlider?.dispatchEvent(
				new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }),
			);
		});

		expect(window.localStorage.getItem(APP_FONT_SIZE_STORAGE_KEY)).toBe("19");
		expect(document.documentElement.style.fontSize).toBe("19px");
		expect(updatedSlider?.getAttribute("aria-valuenow")).toBe("19");

		await act(async () => {
			applyAppZoomAction("zoom-in");
		});

		expect(window.localStorage.getItem(APP_FONT_SIZE_STORAGE_KEY)).toBe("20");
		expect(container.textContent).toContain("20px");
		expect(updatedSlider?.getAttribute("aria-valuenow")).toBe("20");
		expect(increaseButton?.disabled).toBe(true);
	});
});

describe("SettingsView providers in the removed stage", () => {
	it("hides Cline providers without changing saved settings", async () => {
		const provider = {
			models: 1,
			color: "#000",
			letter: "A",
			enabled: true,
		};
		invoke.mockImplementation(async (command: string) => {
			if (command === "get_feature_flags") {
				return { flags: {}, clineProviderStage: { stage: "removed" } };
			}
			if (command === "list_provider_catalog") {
				return {
					providers: [
						{ ...provider, id: "anthropic", name: "Anthropic" },
						{ ...provider, id: "cline", name: "Cline Usage-Billing" },
						{ ...provider, id: "cline-pass", name: "ClinePass" },
					],
					settingsPath: "/tmp/providers.json",
				};
			}
			return { models: [] };
		});
		await act(async () => {
			root.render(
				<LocaleProvider>
					<SettingsView
						onExportDiagnostics={vi.fn()}
						onNavigateSection={vi.fn()}
						section="Providers"
					/>
				</LocaleProvider>,
			);
		});
		await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
		expect(container.textContent).toContain("Anthropic");
		expect(container.textContent).not.toContain("Cline Usage-Billing");
		expect(container.textContent).not.toContain("ClinePass");
		expect(
			invoke.mock.calls.some(
				([command]) => command === "save_provider_settings",
			),
		).toBe(false);
	});
});

describe("SettingsView language", () => {
	it("renders the language picker and follows locale changes", async () => {
		// The module-level provider catalog cache can carry providers over
		// from earlier tests in this file; keep list_provider_models honest
		// so the in-use-provider model load doesn't crash on a missing field.
		invoke.mockImplementation(async (command: string) => {
			if (command === "get_hub_status") {
				return { url: "ws://127.0.0.1:1234", clients: [], events: [] };
			}
			if (command === "list_provider_models") {
				return { models: [] };
			}
			return { telemetryOptOut: false, autoUpdateEnabled: true };
		});

		await act(async () => {
			root.render(
				<LocaleProvider>
					<SettingsView
						onExportDiagnostics={vi.fn()}
						onNavigateSection={vi.fn()}
						section="General"
					/>
				</LocaleProvider>,
			);
		});

		expect(container.textContent).toContain("Language");
		expect(container.querySelector('[aria-label="Language"]')).not.toBeNull();

		await act(async () => {
			window.localStorage.setItem(APP_LOCALE_STORAGE_KEY, "zh-CN");
			window.dispatchEvent(
				new CustomEvent(APP_LOCALE_CHANGE_EVENT, { detail: "zh-CN" }),
			);
		});

		expect(container.textContent).toContain("语言");
		expect(document.documentElement.lang).toBe("zh-CN");
	});
});
