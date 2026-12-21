import fs from "node:fs";
import { serviceClient } from "../support/supabase";
import { type ContentSnapshot, restoreSnapshot } from "../support/snapshot";
import { ADMIN_FILE, SNAPSHOT_FILE, readAdmin } from "./state";

export default async function globalTeardown() {
	const db = serviceClient();
	if (fs.existsSync(SNAPSHOT_FILE)) {
		const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, "utf8")) as ContentSnapshot;
		await restoreSnapshot(db, snapshot);
		fs.rmSync(SNAPSHOT_FILE);
	}
	if (fs.existsSync(ADMIN_FILE)) {
		await db.auth.admin.deleteUser(readAdmin().id).catch(() => {});
		fs.rmSync(ADMIN_FILE);
	}
}
