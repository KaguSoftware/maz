import path from "node:path";
import { defineConfig } from "vitest/config";

const alias = { "@": path.resolve(import.meta.dirname) };

export default defineConfig({
	resolve: { alias },
	test: {
		projects: [
			{
				resolve: { alias },
				test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node" },
			},
			{
				// Talks to the real Supabase project. Needs .env.local with SUPABASE_SECRET_KEY.
				resolve: { alias },
				test: {
					name: "integration",
					include: ["tests/integration/**/*.test.ts"],
					environment: "node",
					setupFiles: ["tests/support/load-env.ts"],
					testTimeout: 60_000,
					hookTimeout: 120_000,
					fileParallelism: false,
				},
			},
		],
	},
});
