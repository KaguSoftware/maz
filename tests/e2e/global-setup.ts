import { randomBytes } from "node:crypto";
import fs from "node:fs";
import { serviceClient } from "../support/supabase";
import { takeSnapshot } from "../support/snapshot";
import { ADMIN_FILE, SNAPSHOT_FILE, STATE_DIR } from "./state";

export default async function globalSetup() {
	const db = serviceClient();
	fs.mkdirSync(STATE_DIR, { recursive: true });

	// A snapshot left by a crashed run is the true original: keep it, never overwrite it.
	if (!fs.existsSync(SNAPSHOT_FILE)) {
		fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify(await takeSnapshot(db)));
	}

	const email = `e2e-admin-${randomBytes(6).toString("hex")}@example.com`;
	const password = randomBytes(18).toString("base64url");
	const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
	if (error || !data.user) throw error ?? new Error("could not create the e2e admin");
	const { error: e } = await db.from("admins").insert({ user_id: data.user.id });
	if (e) throw e;
	fs.writeFileSync(ADMIN_FILE, JSON.stringify({ id: data.user.id, email, password }));
}
