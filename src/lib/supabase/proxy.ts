import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Runs for /admin requests: refreshes the Supabase session cookies and sends
 * signed-out visitors to the login page. Admin rights are checked again on the
 * server (requireAdmin) and enforced by row level security.
 */
export async function updateAdminSession(request: NextRequest): Promise<NextResponse> {
	let response = NextResponse.next({ request });

	const supabase = createServerClient(
		process.env.NEXT_PUBLIC_SUPABASE_URL!,
		process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
		{
			cookies: {
				getAll() {
					return request.cookies.getAll();
				},
				setAll(cookiesToSet) {
					cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
					response = NextResponse.next({ request });
					cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
				},
			},
		},
	);

	// Validates the JWT and refreshes it when needed. Nothing may run between client creation and this call.
	const { data } = await supabase.auth.getClaims();
	const signedIn = Boolean(data?.claims?.sub);
	const isLogin = request.nextUrl.pathname === "/admin/login";

	if (!signedIn && !isLogin) {
		const url = request.nextUrl.clone();
		url.pathname = "/admin/login";
		url.search = "";
		const redirect = NextResponse.redirect(url);
		response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
		return redirect;
	}
	return response;
}
