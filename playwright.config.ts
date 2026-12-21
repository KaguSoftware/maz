import fs from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const envFile = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const PORT = Number(process.env.E2E_PORT ?? 3200);

/**
 * End-to-end tests against a production build (so caching and revalidation are real)
 * and the real Supabase project. Global setup snapshots the editable content and creates
 * a throwaway admin; global teardown restores the snapshot and deletes the admin.
 * Tests share one database, so they run one at a time.
 */
export default defineConfig({
	testDir: "tests/e2e",
	fullyParallel: false,
	workers: 1,
	retries: 0,
	timeout: 60_000,
	expect: { timeout: 15_000 },
	reporter: [["list"]],
	globalSetup: "./tests/e2e/global-setup.ts",
	globalTeardown: "./tests/e2e/global-teardown.ts",
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: "retain-on-failure",
		screenshot: "only-on-failure",
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: {
		// The data cache survives builds; start from the database, not from a previous run's cache.
		command: `rm -rf .next/cache/fetch-cache && ${process.env.E2E_SKIP_BUILD ? "" : "npx next build && "}npx next start -p ${PORT}`,
		url: `http://localhost:${PORT}/en`,
		timeout: 600_000,
		reuseExistingServer: false,
		stdout: "ignore",
		stderr: "pipe",
	},
});
