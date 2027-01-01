// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { APP_LOCALE_STORAGE_KEY, LocaleProvider } from "@/lib/i18n";
import { AddProviderContent, type AddProviderPayload } from "./add-provider";

let container: HTMLDivElement;
let root: Root;

function setInputValue(input: HTMLInputElement, value: string): void {
	const setter = Object.getOwnPropertyDescriptor(
		window.HTMLInputElement.prototype,
		"value",
	)?.set;
	setter?.call(input, value);
	input.dispatchEvent(new Event("input", { bubbles: true }));
}

async function fill(input: HTMLInputElement, value: string): Promise<void> {
	await act(async () => {
		setInputValue(input, value);
		await Promise.resolve();
	});
}

function textInputs(): HTMLInputElement[] {
	return Array.from(
		container.querySelectorAll<HTMLInputElement>('input[type="text"]'),
	);
}

function submitButton(): HTMLButtonElement {
	const label =
		window.localStorage.getItem(APP_LOCALE_STORAGE_KEY) === "zh-CN"
			? "添加提供商"
			: "Add Provider";
	const button = Array.from(
		container.querySelectorAll<HTMLButtonElement>("button"),
	).find((element) => element.textContent?.includes(label));
	expect(button).toBeDefined();
	return button as HTMLButtonElement;
}

async function renderForm(options?: {
	existingProviderIds?: string[];
	onSave?: (payload: AddProviderPayload) => Promise<void>;
	locale?: "en" | "zh-CN";
}): Promise<{
	onSave: (payload: AddProviderPayload) => Promise<void>;
}> {
	if (options?.locale) {
		window.localStorage.setItem(APP_LOCALE_STORAGE_KEY, options.locale);
	}
	const onSave = options?.onSave ?? (async () => {});
	await act(async () => {
		root.render(
			<LocaleProvider>
				<AddProviderContent
					existingProviderIds={options?.existingProviderIds ?? []}
					onBack={() => {}}
					onSave={onSave}
					variant="dialog"
				/>
			</LocaleProvider>,
		);
		await Promise.resolve();
	});
	return { onSave };
}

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
	window.localStorage.clear();
	container = document.createElement("div");
	document.body.appendChild(container);
	root = createRoot(container);
});

afterEach(async () => {
	await act(async () => root.unmount());
	container.remove();
	window.localStorage.clear();
});

describe("AddProviderContent", () => {
	it("renders English labels by default", async () => {
		await renderForm();
		expect(container.textContent).toContain("OpenAI-Compatible Provider");
		expect(container.textContent).toContain("Provider ID");
		expect(container.textContent).toContain("Provider Name");
		expect(container.textContent).toContain("Streaming");
		expect(submitButton().textContent).toBe("Add Provider");
	});

	it("renders localized labels for zh-CN", async () => {
		await renderForm({ locale: "zh-CN" });
		expect(container.textContent).toContain("OpenAI 兼容提供商");
		expect(container.textContent).toContain("提供商 ID");
		expect(container.textContent).toContain("提供商名称");
		expect(container.textContent).toContain("流式");
		expect(container.textContent).toContain("提示词缓存");
		expect(submitButton().textContent).toBe("添加提供商");
	});

	it("flags a duplicate provider ID and blocks saving", async () => {
		await renderForm({ existingProviderIds: ["openai"] });
		const [providerIdInput] = textInputs();
		await fill(providerIdInput, "OpenAI");
		expect(container.textContent).toContain("This provider ID already exists.");
		expect(submitButton().disabled).toBe(true);
	});

	it("saves a normalized payload for a valid form", async () => {
		const saved: AddProviderPayload[] = [];
		await renderForm({
			onSave: async (payload) => {
				saved.push(payload);
			},
		});
		const [providerIdInput, nameInput] = textInputs();
		const baseUrlInput =
			container.querySelector<HTMLInputElement>('input[type="url"]');
		expect(baseUrlInput).not.toBeNull();
		await fill(providerIdInput, "My Provider");
		await fill(nameInput, "Test Provider");
		await fill(baseUrlInput as HTMLInputElement, "https://api.test.com/v1");
		// The model list input is the third text input (ModelIdInput).
		const modelInput = textInputs()[2];
		await fill(modelInput, "gpt-4o");
		await act(async () => {
			modelInput.dispatchEvent(
				new KeyboardEvent("keydown", {
					bubbles: true,
					cancelable: true,
					key: "Enter",
				}),
			);
			await Promise.resolve();
		});
		await act(async () => {
			submitButton().click();
			await Promise.resolve();
			await Promise.resolve();
		});
		expect(saved).toHaveLength(1);
		expect(saved[0]).toMatchObject({
			providerId: "my-provider",
			name: "Test Provider",
			baseUrl: "https://api.test.com/v1",
			models: ["gpt-4o"],
			defaultModelId: "gpt-4o",
		});
		expect(saved[0]?.apiKey).toBeUndefined();
	});
});
