import { randomBytes } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function env(name: string): string {
	const value = process.env[name];
	if (!value) throw new Error(`${name} is not set. The integration and e2e tests need .env.local (see README).`);
	return value;
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } };

/** Secret-key client: bypasses RLS. Only for test setup, checks and cleanup. */
export const serviceClient = () => createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), opts);

/** What a visitor gets. */
export const anonClient = () => createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), opts);

export interface TestUser {
	id: string;
	email: string;
	password: string;
	client: SupabaseClient;
	remove: () => Promise<void>;
}

/** A throwaway account, signed in. `admin` adds it to the admins table. Always call remove(). */
export async function createTestUser(admin: boolean, label = "it"): Promise<TestUser> {
	const service = serviceClient();
	const email = `${label}-${randomBytes(6).toString("hex")}@example.com`;
	const password = randomBytes(18).toString("base64url");
	const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
	if (error || !data.user) throw error ?? new Error("createUser failed");
	const id = data.user.id;
	if (admin) {
		const { error: e } = await service.from("admins").insert({ user_id: id });
		if (e) throw e;
	}
	const client = anonClient();
	const { error: signInError } = await client.auth.signInWithPassword({ email, password });
	if (signInError) throw signInError;
	return {
		id,
		email,
		password,
		client,
		remove: async () => {
			await client.auth.signOut().catch(() => {});
			await service.auth.admin.deleteUser(id);
		},
	};
}

/** A real, tiny PNG (1 × 1). */
export const PNG_1PX = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
	"base64",
);
