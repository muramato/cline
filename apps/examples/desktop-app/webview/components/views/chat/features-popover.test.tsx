// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APP_LOCALE_STORAGE_KEY, LocaleProvider } from "@/lib/i18n";
import { FeaturesPopover } from "./features-popover";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@/lib/desktop-client", () => ({
	desktopClient: { invoke },
	isTauriAvailable: vi.fn(() => false),
	openExternalUrl: vi.fn(),
}));

const DEFAULT_FEATURE_SETTINGS = {
	compactionEnabled: true,
	compactionStrategy: "agentic",
	webSearchEnabled: true,
	toolAutoApprove: false,
	planActMode: "act",
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
	Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
	if (!("ResizeObserver" in globalThis)) {
		Object.assign(globalThis, {
			ResizeObserver: class {
				observe() {}
				unobserve() {}
				disconnect() {}
			},
		});
	}
	Element.prototype.scrollIntoView ??= () => {};
	Element.prototype.hasPointerCapture ??= () => false;
	Element.prototype.setPointerCapture ??= () => {};
	Element.prototype.releasePointerCapture ??= () => {};
	window.localStorage.setItem(APP_LOCALE_STORAGE_KEY, "en");
	invoke.mockReset();
	invoke.mockImplementation(async (command: string) => {
		if (command === "get_feature_settings") {
			return { ...DEFAULT_FEATURE_SETTINGS };
		}
		return {};
	});
	container = document.createElement("div");
	document.body.appendChild(container);
	root = createRoot(container);
});

afterEach(async () => {
	await act(async () => root.unmount());
	container.remove();
	window.localStorage.removeItem(APP_LOCALE_STORAGE_KEY);
	vi.restoreAllMocks();
});

async function click(element: Element): Promise<void> {
	await act(async () => {
		element.dispatchEvent(
			new MouseEvent("click", { bubbles: true, cancelable: true }),
		);
		await Promise.resolve();
	});
}

function trigger(): HTMLButtonElement {
	const element = container.querySelector<HTMLButtonElement>(
		'button[aria-label="Features"]',
	);
	expect(element).not.toBeNull();
	return element as HTMLButtonElement;
}

function switchWithLabel(label: string): HTMLInputElement {
	const element = document.querySelector<HTMLInputElement>(
		`input[role="switch"][aria-label="${label}"]`,
	);
	expect(element).not.toBeNull();
	return element as HTMLInputElement;
}

async function clickSwitch(label: string): Promise<void> {
	await act(async () => {
		switchWithLabel(label).click();
		await Promise.resolve();
	});
}

async function renderPopover(): Promise<void> {
	await act(async () => {
		root.render(
			<LocaleProvider>
				<FeaturesPopover />
			</LocaleProvider>,
		);
	});
	await click(trigger());
}

describe("FeaturesPopover", () => {
	it("loads feature settings when opened", async () => {
		await renderPopover();
		expect(invoke).toHaveBeenCalledWith("get_feature_settings");
		expect(switchWithLabel("Web Search").checked).toBe(true);
		expect(switchWithLabel("Auto Approve").checked).toBe(false);
	});

	it("toggles web search and persists the new value", async () => {
		await renderPopover();
		await clickSwitch("Web Search");
		expect(invoke).toHaveBeenCalledWith("set_web_search_enabled", {
			enabled: false,
		});
		expect(switchWithLabel("Web Search").checked).toBe(false);
	});

	it("disables compaction through set_compaction_mode", async () => {
		await renderPopover();
		await clickSwitch("Auto Compact");
		expect(invoke).toHaveBeenCalledWith("set_compaction_mode", {
			mode: "off",
		});
	});

	it("re-enables compaction with the current strategy", async () => {
		invoke.mockImplementation(async (command: string) => {
			if (command === "get_feature_settings") {
				return { ...DEFAULT_FEATURE_SETTINGS, compactionEnabled: false };
			}
			return {};
		});
		await renderPopover();
		await clickSwitch("Auto Compact");
		expect(invoke).toHaveBeenCalledWith("set_compaction_mode", {
			mode: "agentic",
		});
	});

	it("toggles tool auto approve", async () => {
		await renderPopover();
		await clickSwitch("Auto Approve");
		expect(invoke).toHaveBeenCalledWith("set_tool_auto_approve", {
			enabled: true,
		});
	});

	it("rolls the switch back when persistence fails", async () => {
		invoke.mockImplementation(async (command: string) => {
			if (command === "get_feature_settings") {
				return { ...DEFAULT_FEATURE_SETTINGS };
			}
			if (command === "set_web_search_enabled") {
				throw new Error("disk full");
			}
			return {};
		});
		await renderPopover();
		await clickSwitch("Web Search");
		// Optimistic flip happened, then the failure rolled it back.
		expect(switchWithLabel("Web Search").checked).toBe(true);
	});
});
