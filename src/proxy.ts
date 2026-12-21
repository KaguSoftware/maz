import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { updateAdminSession } from "./lib/supabase/proxy";

const intl = createMiddleware(routing);

export default function proxy(request: NextRequest) {
	// The admin panel is English-only and needs a fresh Supabase session; the site needs locales.
	if (request.nextUrl.pathname === "/admin" || request.nextUrl.pathname.startsWith("/admin/")) {
		return updateAdminSession(request);
	}
	return intl(request);
}

export const config = {
	// Everything except API routes, Next internals, the isolated /lab dev route
	// and files with an extension (photos in /public).
	matcher: ["/((?!api|trpc|_next|_vercel|lab|.*\\..*).*)"],
};
