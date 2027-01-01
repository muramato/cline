"use client";

import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";
import {
	type AppLocale,
	readStoredAppLocale,
	setStoredAppLocale,
	subscribeToAppLocale,
} from "./locale";
import { type MessageKey, type TranslateParams, translate } from "./messages";

type LocaleContextValue = {
	locale: AppLocale;
	setLocale: (locale: AppLocale) => void;
	t: (key: MessageKey, params?: TranslateParams) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
	const [locale, setLocaleState] = useState<AppLocale>(() => {
		if (typeof window === "undefined") {
			return "en";
		}
		return readStoredAppLocale();
	});

	// Keep <html lang> in sync with the active locale (SSR renders "en";
	// suppressHydrationWarning on <html> covers the mismatch).
	useEffect(() => {
		if (typeof document !== "undefined") {
			document.documentElement.lang = locale;
		}
	}, [locale]);

	// Locale changes can also originate outside React (e.g. a future
	// keyboard shortcut); the storage event keeps every consumer current.
	useEffect(() => subscribeToAppLocale(setLocaleState), []);

	const setLocale = useCallback((nextLocale: AppLocale) => {
		setLocaleState(setStoredAppLocale(nextLocale));
	}, []);

	const t = useCallback(
		(key: MessageKey, params?: TranslateParams) =>
			translate(locale, key, params),
		[locale],
	);

	const value = useMemo(
		() => ({ locale, setLocale, t }),
		[locale, setLocale, t],
	);

	return (
		<LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
	);
}

export function useLocale(): LocaleContextValue {
	const context = useContext(LocaleContext);
	if (!context) {
		throw new Error("useLocale must be used within a LocaleProvider");
	}
	return context;
}

export type { AppLocale } from "./locale";
export {
	APP_LOCALE_CHANGE_EVENT,
	APP_LOCALE_STORAGE_KEY,
	APP_LOCALES,
	isAppLocale,
	LOCALE_LABELS,
} from "./locale";
export type { MessageKey, TranslateParams } from "./messages";
