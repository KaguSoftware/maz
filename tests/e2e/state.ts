import fs from "node:fs";
import path from "node:path";

export const STATE_DIR = path.resolve(process.cwd(), "tests/e2e/.state");
export const SNAPSHOT_FILE = path.join(STATE_DIR, "snapshot.json");
export const ADMIN_FILE = path.join(STATE_DIR, "admin.json");

export interface E2EAdmin {
	id: string;
	email: string;
	password: string;
}

export const readAdmin = (): E2EAdmin => JSON.parse(fs.readFileSync(ADMIN_FILE, "utf8"));
