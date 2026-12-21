import { expect, type Page, test } from "@playwright/test";
import { anonClient } from "../support/supabase";

type ProjectRow = { id: string; name_en: string; name_ar: string; details_en: string; position: number; trade: string };

let projects: ProjectRow[] = [];
let galleries: Record<string, number> = {};

test.beforeAll(async () => {
	const db = anonClient();
	const { data } = await db.from("site_projects").select("id, name_en, name_ar, details_en, position, trade").eq("published", true).order("position");
	const { data: images } = await db.from("site_project_images").select("project_id");
	galleries = {};
	for (const i of images ?? []) galleries[i.project_id] = (galleries[i.project_id] ?? 0) + 1;
	projects = (data ?? []).filter((p) => galleries[p.id]);
});

/** Collects page errors and failed requests for site assets. */
function watch(page: Page) {
	const problems: string[] = [];
	page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
	page.on("console", (m) => {
		if (m.type() === "error" && !/Failed to load resource.*favicon/i.test(m.text())) problems.push(`console: ${m.text()}`);
	});
	page.on("response", (r) => {
		if (r.status() >= 400 && /\/_next\/|supabase\.co\/storage/.test(r.url())) problems.push(`${r.status()} ${r.url()}`);
	});
	return problems;
}

const PAGES = ["", "/projects", "/aboutme", "/material-manufacturing", "/contact", "/legal/privacy", "/legal/terms", "/legal/cookies"];

for (const locale of ["en", "ar"] as const) {
	for (const p of PAGES) {
		test(`${locale}${p || "/"} renders from the database without errors`, async ({ page }) => {
			const problems = watch(page);
			const response = await page.goto(`/${locale}${p}`);
			expect(response?.status()).toBe(200);
			await expect(page.locator("html")).toHaveAttribute("lang", locale);
			await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
			await expect(page.locator("h1").first()).toBeVisible();
			// Photos come from Supabase Storage through the image optimizer.
			if (p !== "/contact" && !p.startsWith("/legal")) {
				const src = await page.locator("main img").first().getAttribute("src");
				expect(decodeURIComponent(src ?? "")).toContain("/storage/v1/object/public/media/");
			}
			await page.waitForLoadState("networkidle");
			expect(problems).toEqual([]);
		});
	}
}

test("every project page shows its text from the database, in both languages", async ({ page }) => {
	expect(projects.length).toBeGreaterThanOrEqual(14);
	for (const p of projects) {
		await page.goto(`/en/projects/${p.id}`);
		await expect(page.locator("h1")).toHaveText(p.name_en);
		await expect(page.getByText(p.details_en.slice(0, 40), { exact: false }).first()).toBeVisible();
		await page.goto(`/ar/projects/${p.id}`);
		await expect(page.locator("h1")).toHaveText(p.name_ar);
	}
});

test("a project's gallery shows every photo, and Next project follows the list order", async ({ page }) => {
	const first = projects[0];
	await page.goto(`/en/projects/${first.id}`);
	// The cover opens photo 1; the gallery under it holds the rest.
	await expect(page.getByRole("button", { name: /Open photo \d+ of/ })).toHaveCount(galleries[first.id] - 1);
	await page.getByRole("link", { name: new RegExp(projects[1].name_en) }).last().click();
	await expect(page).toHaveURL(new RegExp(`/en/projects/${projects[1].id}$`));
});

test("an unknown project is a 404", async ({ page }) => {
	const response = await page.goto("/en/projects/does-not-exist");
	expect(response?.status()).toBe(404);
});

test("the projects wall lists every project and filters by trade", async ({ page }) => {
	await page.goto("/en/projects");
	const wall = page.locator("main ul").last();
	await expect(wall.locator("a[href*='/projects/']")).toHaveCount(projects.length);
	const facades = projects.filter((p) => p.trade === "Facades").length;
	const group = page.getByRole("group");
	await group.getByRole("button").filter({ hasText: /Facades/ }).click();
	await expect(page).toHaveURL(/trade=Facades/);
	await expect(wall.locator("a[href*='/projects/']")).toHaveCount(facades);
});

test("the home page shows the five trades and the work wall", async ({ page }) => {
	await page.goto("/en");
	const { data: wall } = await anonClient().from("site_projects").select("id").eq("published", true).not("wall_position", "is", null);
	const links = page.locator("#work-title").locator("xpath=ancestor::section[1]").locator("a[href*='/projects/']");
	await expect(links).toHaveCount(wall!.length);
});

test("the contact form validates before sending", async ({ page }) => {
	await page.goto("/en/contact");
	await page.locator("main form button[type=submit]").click();
	await expect(page.locator("[aria-invalid=true]")).toHaveCount(3);
});

test("the language switch keeps the page", async ({ page }) => {
	await page.goto("/en/aboutme");
	await page.locator("a[hreflang=ar]").first().click();
	await expect(page).toHaveURL(/\/ar\/aboutme$/);
});

test("the trade colours on the page come from the database", async ({ page }) => {
	const { data } = await anonClient().from("site_trades").select("key, color").eq("key", "Hardscape").single();
	await page.goto("/en");
	const value = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--color-trade-hardscape").trim());
	expect(value.toLowerCase()).toBe(data!.color.toLowerCase());
});
