import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { handleCommand } from "./commands";
import { createSidecarContext } from "./context";
import type { SidecarContext } from "./types";

function createContext(): SidecarContext {
	return createSidecarContext("/local/workspace");
}

let dataDir: string;

beforeEach(() => {
	dataDir = mkdtempSync(join(tmpdir(), "cline-commands-features-"));
	process.env.CLINE_DATA_DIR = dataDir;
});

afterEach(() => {
	delete process.env.CLINE_DATA_DIR;
	try {
		rmSync(dataDir, { recursive: true, force: true });
	} catch {
		// Windows keeps sqlite session-store handles open; tolerate leftovers.
	}
});

describe("feature settings commands", () => {
	it("returns SDK defaults when no feature settings are stored", async () => {
		const ctx = createContext();
		const result = await handleCommand(ctx, "get_feature_settings");
		expect(result).toMatchObject({
			compactionEnabled: true,
			compactionStrategy: "agentic",
			webSearchEnabled: true,
			toolAutoApprove: false,
			planActMode: "act",
		});
	});

	it("persists the compaction mode and validates the value", async () => {
		const ctx = createContext();
		await handleCommand(ctx, "set_compaction_mode", { mode: "off" });
		expect(await handleCommand(ctx, "get_feature_settings")).toMatchObject({
			compactionEnabled: false,
		});
		await expect(
			handleCommand(ctx, "set_compaction_mode", { mode: "bogus" }),
		).rejects.toThrow("mode must be one of: off, basic, agentic");
		await handleCommand(ctx, "set_compaction_mode", { mode: "basic" });
		expect(await handleCommand(ctx, "get_feature_settings")).toMatchObject({
			compactionEnabled: true,
			compactionStrategy: "basic",
		});
	});

	it("toggles web search and validates the boolean", async () => {
		const ctx = createContext();
		await handleCommand(ctx, "set_web_search_enabled", { enabled: false });
		expect(await handleCommand(ctx, "get_feature_settings")).toMatchObject({
			webSearchEnabled: false,
		});
		await expect(
			handleCommand(ctx, "set_web_search_enabled", { enabled: "yes" }),
		).rejects.toThrow("enabled must be a boolean");
		await handleCommand(ctx, "set_web_search_enabled", { enabled: true });
		expect(await handleCommand(ctx, "get_feature_settings")).toMatchObject({
			webSearchEnabled: true,
		});
	});

	it("toggles tool auto approve", async () => {
		const ctx = createContext();
		await handleCommand(ctx, "set_tool_auto_approve", { enabled: true });
		expect(await handleCommand(ctx, "get_feature_settings")).toMatchObject({
			toolAutoApprove: true,
		});
		await expect(
			handleCommand(ctx, "set_tool_auto_approve", { enabled: 1 }),
		).rejects.toThrow("enabled must be a boolean");
	});

	it("sets the default plan/act mode and validates it", async () => {
		const ctx = createContext();
		await handleCommand(ctx, "set_plan_act_mode", { mode: "plan" });
		expect(await handleCommand(ctx, "get_feature_settings")).toMatchObject({
			planActMode: "plan",
		});
		await expect(
			handleCommand(ctx, "set_plan_act_mode", { mode: "yolo" }),
		).rejects.toThrow("mode must be one of: plan, act");
		await handleCommand(ctx, "set_plan_act_mode", { mode: "act" });
		expect(await handleCommand(ctx, "get_feature_settings")).toMatchObject({
			planActMode: "act",
		});
	});
});
