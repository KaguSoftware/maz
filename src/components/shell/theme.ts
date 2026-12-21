"use client";

import { useSyncExternalStore } from "react";
import { THEME_STORAGE_KEY } from "./themeScript";

export type Theme = "light" | "dark";

/** The theme currently on <html data-theme>. Client only. */
export function getTheme(): Theme {
	return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function subscribe(onChange: () => void): () => void {
	const observer = new MutationObserver(onChange);
	observer.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ["data-theme"],
	});
	return () => observer.disconnect();
}

/**
 * The resolved theme, live. Renders "light" on the server and during
 * hydration, then the real value: do not branch markup on it that must match
 * the first paint (use the `dark:` variant or the surface variables for that).
 */
export function useTheme(): Theme {
	return useSyncExternalStore(subscribe, getTheme, () => "light");
}

/**
 * Set and remember the theme, or pass "system" to forget the choice and
 * follow the OS setting again.
 */
export function setTheme(theme: Theme | "system"): void {
	const root = document.documentElement;
	try {
		if (theme === "system") localStorage.removeItem(THEME_STORAGE_KEY);
		else localStorage.setItem(THEME_STORAGE_KEY, theme);
	} catch {
		// Storage can be blocked: the choice then lasts for this page only.
	}
	const resolved: Theme =
		theme === "system"
			? window.matchMedia("(prefers-color-scheme: dark)").matches
				? "dark"
				: "light"
			: theme;
	root.setAttribute("data-theme", resolved);
}
