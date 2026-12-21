import { defineRouting } from "next-intl/routing";
import { createNavigation } from "next-intl/navigation";

export const routing = defineRouting({
	locales: ["en", "ar"],
	defaultLocale: "en",
});

export type Locale = (typeof routing.locales)[number];

// Locale-aware wrappers around the Next.js navigation APIs.
// `usePathname()` returns the path without the locale prefix.
export const { Link, redirect, usePathname, useRouter, getPathname } =
	createNavigation(routing);
