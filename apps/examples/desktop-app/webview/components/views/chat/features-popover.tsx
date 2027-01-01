"use client";

import { Switch } from "@cline/ui";
import { Settings2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { desktopClient } from "@/lib/desktop-client";
import { useLocale } from "@/lib/i18n";

type CompactionStrategy = "basic" | "agentic";
type PlanActMode = "plan" | "act";

type FeatureSettings = {
	compactionEnabled: boolean;
	compactionStrategy: CompactionStrategy;
	webSearchEnabled: boolean;
	toolAutoApprove: boolean;
	planActMode: PlanActMode;
};

// Mirrors the sidecar defaults in get_feature_settings so the popover never
// flashes an empty state before the first load resolves.
const DEFAULT_FEATURE_SETTINGS: FeatureSettings = {
	compactionEnabled: true,
	compactionStrategy: "agentic",
	webSearchEnabled: true,
	toolAutoApprove: false,
	planActMode: "act",
};

function FeatureRow({
	control,
	description,
	title,
}: {
	control: React.ReactNode;
	description?: string;
	title: string;
}) {
	return (
		<div className="flex items-center justify-between gap-4 rounded-md px-2 py-2 hover:bg-surface-hover">
			<div className="flex min-w-0 flex-col gap-0.5">
				<p className="text-sm font-medium text-foreground">{title}</p>
				{description ? (
					<p className="text-xs text-muted-foreground">{description}</p>
				) : null}
			</div>
			<div className="flex shrink-0 items-center gap-2">{control}</div>
		</div>
	);
}

/**
 * Feature settings popover for the composer's settings row, beside the model
 * selector. Every toggle persists to the shared global settings store via the
 * sidecar, so choices stay in sync with the CLI's settings UI.
 */
export function FeaturesPopover() {
	const { t } = useLocale();
	const [open, setOpen] = useState(false);
	const [settings, setSettings] = useState<FeatureSettings>(
		DEFAULT_FEATURE_SETTINGS,
	);

	useEffect(() => {
		if (!open) {
			return;
		}
		let cancelled = false;
		void desktopClient
			.invoke<FeatureSettings>("get_feature_settings")
			.then((next) => {
				if (!cancelled) {
					setSettings(next);
				}
			})
			.catch(() => {
				// Keep the defaults/previous values; the popover stays usable
				// and the next open retries.
			});
		return () => {
			cancelled = true;
		};
	}, [open]);

	const applySettings = useCallback(
		(next: FeatureSettings, command: string, args: Record<string, unknown>) => {
			const previous = settings;
			setSettings(next);
			void desktopClient.invoke(command, args).catch((error: unknown) => {
				setSettings(previous);
				toast({
					title: t("features.update_failed"),
					description: error instanceof Error ? error.message : String(error),
				});
			});
		},
		[settings, t],
	);

	const toggleWebSearch = (enabled: boolean) =>
		applySettings(
			{ ...settings, webSearchEnabled: enabled },
			"set_web_search_enabled",
			{ enabled },
		);

	const toggleCompaction = (enabled: boolean) =>
		applySettings(
			{ ...settings, compactionEnabled: enabled },
			"set_compaction_mode",
			{ mode: enabled ? settings.compactionStrategy : "off" },
		);

	const changeCompactionStrategy = (strategy: string) => {
		if (strategy !== "basic" && strategy !== "agentic") {
			return;
		}
		applySettings(
			{ ...settings, compactionStrategy: strategy, compactionEnabled: true },
			"set_compaction_mode",
			{ mode: strategy },
		);
	};

	const toggleAutoApprove = (enabled: boolean) =>
		applySettings(
			{ ...settings, toolAutoApprove: enabled },
			"set_tool_auto_approve",
			{ enabled },
		);

	const changeDefaultMode = (mode: string) => {
		if (mode !== "plan" && mode !== "act") {
			return;
		}
		applySettings({ ...settings, planActMode: mode }, "set_plan_act_mode", {
			mode,
		});
	};

	return (
		<Popover onOpenChange={setOpen} open={open}>
			<PopoverTrigger asChild>
				<button
					aria-label={t("features.title")}
					className="rounded-md p-2 text-muted-foreground hover:bg-surface-hover"
					title={t("features.title")}
					type="button"
				>
					<Settings2 className="size-3" />
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-84 p-1.5">
				<div className="flex flex-col">
					<FeatureRow
						control={
							<Switch
								aria-label={t("features.web_search")}
								checked={settings.webSearchEnabled}
								onCheckedChange={toggleWebSearch}
							/>
						}
						description={t("features.web_search.description")}
						title={t("features.web_search")}
					/>
					<FeatureRow
						control={
							<>
								<Select
									disabled={!settings.compactionEnabled}
									onValueChange={changeCompactionStrategy}
									value={settings.compactionStrategy}
								>
									<SelectTrigger
										aria-label={t("features.compaction.strategy")}
										className="w-24"
										size="sm"
									>
										<SelectValue />
									</SelectTrigger>
									<SelectContent align="end">
										<SelectItem value="basic">
											{t("features.compaction.strategy.basic")}
										</SelectItem>
										<SelectItem value="agentic">
											{t("features.compaction.strategy.agentic")}
										</SelectItem>
									</SelectContent>
								</Select>
								<Switch
									aria-label={t("features.compaction")}
									checked={settings.compactionEnabled}
									onCheckedChange={toggleCompaction}
								/>
							</>
						}
						description={t("features.compaction.description")}
						title={t("features.compaction")}
					/>
					<FeatureRow
						control={
							<Switch
								aria-label={t("features.auto_approve")}
								checked={settings.toolAutoApprove}
								onCheckedChange={toggleAutoApprove}
							/>
						}
						description={t("features.auto_approve.description")}
						title={t("features.auto_approve")}
					/>
					<FeatureRow
						control={
							<Select
								onValueChange={changeDefaultMode}
								value={settings.planActMode}
							>
								<SelectTrigger
									aria-label={t("features.default_mode")}
									className="w-24"
									size="sm"
								>
									<SelectValue />
								</SelectTrigger>
								<SelectContent align="end">
									<SelectItem value="plan">Plan</SelectItem>
									<SelectItem value="act">Act</SelectItem>
								</SelectContent>
							</Select>
						}
						title={t("features.default_mode")}
					/>
				</div>
			</PopoverContent>
		</Popover>
	);
}
