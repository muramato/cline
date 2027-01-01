export const APP_LOCALE_STORAGE_KEY = "cline.code.locale.v1";
export const APP_LOCALE_CHANGE_EVENT = "cline-app-locale-change";

export const APP_LOCALES = ["en", "zh-CN"] as const;

export type AppLocale = (typeof APP_LOCALES)[number];

export const DEFAULT_APP_LOCALE: AppLocale = "en";

// Language names stay in their native script so users can always find their
// own language in the picker regardless of the current UI language.
export const LOCALE_LABELS: Record<AppLocale, string> = {
	en: "English",
	"zh-CN": "简体中文",
};

export function isAppLocale(value: unknown): value is AppLocale {
	return (
		typeof value === "string" &&
		(APP_LOCALES as readonly string[]).includes(value)
	);
}

function applyAppLocale(locale: AppLocale): AppLocale {
	if (typeof document !== "undefined") {
		document.documentElement.lang = locale;
	}
	if (typeof window !== "undefined") {
		window.dispatchEvent(
			new CustomEvent<AppLocale>(APP_LOCALE_CHANGE_EVENT, {
				detail: locale,
			}),
		);
	}
	return locale;
}

export function readStoredAppLocale(): AppLocale {
	try {
		const stored = window.localStorage.getItem(APP_LOCALE_STORAGE_KEY);
		return isAppLocale(stored) ? stored : DEFAULT_APP_LOCALE;
	} catch {
		return DEFAULT_APP_LOCALE;
	}
}

export function setStoredAppLocale(locale: AppLocale): AppLocale {
	try {
		window.localStorage.setItem(APP_LOCALE_STORAGE_KEY, locale);
	} catch {
		// Applying still works for this session when persistence is unavailable.
	}
	return applyAppLocale(locale);
}

export function subscribeToAppLocale(
	onChange: (locale: AppLocale) => void,
): () => void {
	const handleChange = (event: Event) => {
		if (event instanceof CustomEvent && isAppLocale(event.detail)) {
			onChange(event.detail);
		}
	};
	window.addEventListener(APP_LOCALE_CHANGE_EVENT, handleChange);
	return () =>
		window.removeEventListener(APP_LOCALE_CHANGE_EVENT, handleChange);
}
