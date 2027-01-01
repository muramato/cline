import type { AppLocale } from "./locale";
import en from "./locales/en.json";
import zhCN from "./locales/zh-CN.json";

/**
 * Message keys are typed from the English dictionary so every `t()` call is
 * checked at compile time. The zh-CN dictionary is required to cover the same
 * keys (Record<AppLocale, Record<MessageKey, string>> below), and any key
 * missing at runtime falls back to English, then to the key itself.
 */
export type MessageKey = keyof typeof en;

export type TranslateParams = Record<string, string | number>;

/** Replaces `{name}` placeholders; unknown placeholders are kept verbatim. */
export function interpolate(template: string, params: TranslateParams): string {
	return template.replace(/\{(\w+)\}/g, (match, name: string) => {
		const value = params[name];
		return value === undefined ? match : String(value);
	});
}

const dictionaries: Record<AppLocale, Record<MessageKey, string>> = {
	en,
	"zh-CN": zhCN,
};

export function translate(
	locale: AppLocale,
	key: MessageKey,
	params?: TranslateParams,
): string {
	// Indexed through Record<string, string> so a key missing from a
	// dictionary at runtime (should the JSON drift from the types) still
	// degrades gracefully instead of rendering "undefined".
	const english = (en as Record<string, string>)[key] ?? key;
	const template =
		(dictionaries[locale] as Record<string, string>)[key] ?? english;
	if (!params) {
		return template;
	}
	return interpolate(template, params);
}
