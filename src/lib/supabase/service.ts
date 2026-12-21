import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only client with the secret key: bypasses row level security.
 * Used for one thing on the public site: reading the private contact-form settings.
 * Returns null when SUPABASE_SECRET_KEY is not configured.
 */
export function createServiceClient(): SupabaseClient | null {
	const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
	const key = process.env.SUPABASE_SECRET_KEY;
	if (!url || !key || typeof window !== "undefined") return null;
	return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
