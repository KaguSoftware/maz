import { randomBytes } from "node:crypto";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { PNG_1PX, anonClient, createTestUser, serviceClient } from "../support/supabase";
import { readAdmin } from "./state";

const tag = randomBytes(3).toString("hex");
const db = serviceClient();

/** A real image the browser can decode: a 1 × 1 PNG under a chosen name. */
const png = (name: string) => ({ name, mimeType: "image/png", buffer: PNG_1PX });

/** Form errors. Next's route announcer also has role="alert", outside <main>. */
const formAlert = (page: Page) => page.locator("main [role=alert]");

/** The admin card with this heading, so status messages of other cards never match. */
const card = (page: Page, title: string | RegExp) =>
	page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: title }) });

/** Waits for the save result of one card. */
const saved = (page: Page, title: string | RegExp, text = "Saved.") => expect(card(page, title).getByRole("status")).toHaveText(text);

/** Opens an admin page and waits until it is fully there: loading screen gone, scripts loaded (hydrated). */
async function open(page: Page, path: string) {
	await page.goto(path);
	await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
	await page.waitForLoadState("networkidle");
}

async function signIn(page: Page, email: string, password: string) {
	await open(page, "/admin/login");
	await page.getByLabel("Email").fill(email);
	await page.getByLabel("Password").fill(password);
	await page.getByRole("button", { name: "Sign in" }).click();
}

test.describe("signing in", () => {
	test("the panel sends signed-out visitors to the login page", async ({ page }) => {
		for (const path of ["/admin", "/admin/projects", "/admin/text", "/admin/settings"]) {
			await page.goto(path);
			await expect(page).toHaveURL(/\/admin\/login$/);
		}
	});

	test("a wrong password is refused", async ({ page }) => {
		await signIn(page, readAdmin().email, "wrong-password");
		await expect(formAlert(page)).toContainText("do not match");
		await expect(page).toHaveURL(/\/admin\/login$/);
	});

	test("a signed-in account that is not an admin is refused", async ({ page }) => {
		const user = await createTestUser(false, "e2e-user");
		try {
			await signIn(page, user.email, user.password);
			await expect(formAlert(page)).toContainText("does not have admin access");
			await open(page, "/admin");
			await expect(page).toHaveURL(/\/admin\/login$/);
		} finally {
			await user.remove();
		}
	});
});

test.describe("the admin panel", () => {
	test.describe.configure({ mode: "serial" });

	let context: BrowserContext;
	let page: Page;
	const projectId = `e2e-${tag}`;

	test.beforeAll(async ({ browser }) => {
		context = await browser.newContext();
		page = await context.newPage();
		const admin = readAdmin();
		await signIn(page, admin.email, admin.password);
		await expect(page.getByRole("heading", { level: 1, name: "Management" })).toBeVisible();
	});

	test.afterAll(async () => {
		await context.close();
	});

	test("the overview counts the content", async () => {
		const { count } = await db.from("site_projects").select("*", { count: "exact", head: true }).eq("published", true);
		await open(page, "/admin");
		await expect(page.getByRole("link", { name: /Published projects/ })).toContainText(String(count));
	});

	test("every admin page opens", async () => {
		for (const [path, heading] of [
			["/admin/projects", "Projects"],
			["/admin/walls", "Home & projects layout"],
			["/admin/trades", "Trades"],
			["/admin/text", "Page text"],
			["/admin/legal", "Legal pages"],
			["/admin/settings", "Settings & photos"],
			["/admin/media", "Media library"],
			["/admin/projects/KFU", "King Faisal University"],
			["/admin/projects/new", "New project"],
		]) {
			await open(page, path);
			await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
		}
	});

	test("page text: an edit shows on the site straight away", async () => {
		await open(page, "/admin/text?q=home.intro.title");
		const field = page.getByLabel("home.intro.title (English)");
		const original = await field.inputValue();
		const changed = `E2E headline ${tag}`;
		await field.fill(changed);
		await page.getByRole("button", { name: "Save 1 change" }).click();
		await expect(page.getByRole("status").filter({ hasText: "Saved 1 text." })).toBeVisible();

		const site = await context.newPage();
		await site.goto("/en");
		await expect(site.locator("h1").first()).toContainText(changed);

		await field.fill(original);
		await page.getByRole("button", { name: "Save 1 change" }).click();
		await expect(page.getByRole("status").filter({ hasText: "Saved 1 text." })).toBeVisible();
		await site.goto("/en");
		await expect(site.getByText(changed)).toHaveCount(0);
		await site.close();
	});

	test("page text: the Arabic side is saved separately", async () => {
		await open(page, "/admin/text?q=contact.headline");
		await page.getByLabel("contact.headline (Arabic)").fill(`عنوان ${tag}`);
		await page.getByRole("button", { name: "Save 1 change" }).click();
		await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
		const site = await context.newPage();
		await site.goto("/ar/contact");
		await expect(site.locator("h1")).toContainText(`عنوان ${tag}`);
		await site.close();
	});

	test("projects: create, add photos, publish, edit, reorder photos, unpublish, delete", async () => {
		await open(page, "/admin/projects/new");
		await page.getByLabel("Project id").fill(projectId);
		await page.getByLabel("Trade").selectOption("Facades");
		await page.getByLabel("Name (English)").fill(`E2E project ${tag}`);
		await page.getByLabel("Name (Arabic)").fill(`مشروع ${tag}`);
		await page.getByLabel("Scope (short line under the title) (English)").fill("Test scope");
		await page.getByLabel("Scope (short line under the title) (Arabic)").fill("نطاق");
		await page.getByLabel("Details (paragraph) (English)").fill(`Details of the e2e project ${tag}.`);
		await page.getByRole("button", { name: "Create project" }).click();
		await expect(page).toHaveURL(new RegExp(`/admin/projects/${projectId}$`));

		// Upload two photos, make the second the cover.
		await expect(page.getByLabel("Upload photos")).toBeEnabled();
		await page.getByLabel("Upload photos").setInputFiles([png(`first-${tag}.png`), png(`second-${tag}.png`)]);
		const gallery = page.getByRole("list", { name: "Gallery" });
		await expect(gallery.getByRole("listitem")).toHaveCount(2);
		const secondPath = (await gallery.getByRole("listitem").nth(1).locator("p").textContent())!.trim();
		await page.getByRole("button", { name: `Make ${secondPath} the cover` }).click();
		await page.getByRole("button", { name: "Save photos" }).click();
		await saved(page, "Photos");
		const { data: imgs } = await db.from("site_project_images").select("path").eq("project_id", projectId).order("position");
		expect(imgs!.map((i) => i.path)[0]).toBe(secondPath);

		// Publish.
		await page.getByLabel("Published (visible on the site)").check();
		await page.getByRole("button", { name: "Save project" }).click();
		await saved(page, "Text");

		const site = await context.newPage();
		await site.goto(`/en/projects/${projectId}`);
		await expect(site.locator("h1")).toHaveText(`E2E project ${tag}`);
		await expect(site.getByText("Test scope")).toBeVisible();
		const cover = await site.locator("main img").first().getAttribute("src");
		expect(decodeURIComponent(cover!)).toContain(secondPath);
		await site.goto(`/ar/projects/${projectId}`);
		await expect(site.locator("h1")).toHaveText(`مشروع ${tag}`);
		await site.goto("/en/projects");
		await expect(site.locator(`a[href$='/projects/${projectId}']`).first()).toBeVisible();

		// Edit the name.
		await page.getByLabel("Name (English)").fill(`E2E renamed ${tag}`);
		await page.getByRole("button", { name: "Save project" }).click();
		await saved(page, "Text");
		await site.goto(`/en/projects/${projectId}`);
		await expect(site.locator("h1")).toHaveText(`E2E renamed ${tag}`);

		// Unpublish from the list, then publish again.
		await open(page, "/admin/projects");
		await page.getByRole("button", { name: `Unpublish ${projectId}` }).click();
		await expect(page.getByRole("status").filter({ hasText: "is now a draft" })).toBeVisible();
		expect((await site.goto(`/en/projects/${projectId}`))?.status()).toBe(404);
		await page.getByRole("button", { name: `Publish ${projectId}` }).click();
		await expect(page.getByRole("status").filter({ hasText: "is published" })).toBeVisible();
		expect((await site.goto(`/en/projects/${projectId}`))?.status()).toBe(200);

		// Move it to the top of the list: it becomes P-01.
		const rows = page.locator("[data-testid^=project-row-]");
		const count = await rows.count();
		for (let i = 0; i < count - 1; i++) await page.getByRole("button", { name: `Move ${projectId} up` }).click();
		await page.getByRole("button", { name: "Save order" }).click();
		await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
		await site.goto(`/en/projects/${projectId}`);
		await expect(site.getByText("P-01", { exact: true })).toBeVisible();

		// Delete.
		await open(page, `/admin/projects/${projectId}`);
		await page.getByRole("button", { name: "Delete project" }).click();
		await page.getByRole("button", { name: "Yes, delete" }).click();
		await expect(page).toHaveURL(/\/admin\/projects$/);
		expect((await site.goto(`/en/projects/${projectId}`))?.status()).toBe(404);
		expect((await db.from("site_projects").select("id").eq("id", projectId)).data).toEqual([]);
		await site.close();
	});

	test("projects: a duplicate id and a missing name are refused with a message", async () => {
		await open(page, "/admin/projects/new");
		await page.getByLabel("Project id").fill("KFU");
		await page.getByLabel("Name (English)").fill("Dup");
		await page.getByLabel("Name (Arabic)").fill("مكرر");
		await page.getByRole("button", { name: "Create project" }).click();
		await expect(formAlert(page)).toContainText('already exists');
		await page.getByLabel("Project id").fill(`e2e-x-${tag}`);
		await page.getByLabel("Name (English)").fill("");
		await page.getByRole("button", { name: "Create project" }).click();
		await expect(formAlert(page)).toContainText("name_en: Required.");
	});

	test("layout: tile sizes and the home work wall save", async () => {
		await open(page, "/admin/walls");
		await page.getByLabel("Tile size for KFU").selectOption("small");
		await page.getByRole("button", { name: "Save projects wall" }).click();
		await saved(page, "Projects page wall");
		expect((await db.from("site_projects").select("tile_size").eq("id", "KFU").single()).data!.tile_size).toBe("small");

		const wall = page.getByRole("list", { name: "Work wall" });
		const before = await wall.getByRole("listitem").count();
		await page.getByRole("button", { name: /^Remove / }).first().click();
		await page.getByRole("button", { name: "Save work wall" }).click();
		await saved(page, "Home page: Work wall");
		const site = await context.newPage();
		await site.goto("/en");
		const links = site.locator("#work-title").locator("xpath=ancestor::section[1]").locator("a[href*='/projects/']");
		await expect(links).toHaveCount(before - 1);
		await site.close();
	});

	test("trades: a colour change reaches the site's CSS", async () => {
		await open(page, "/admin/trades");
		await page.getByLabel("Colour hex for Hardscape").fill("#123456");
		await page.getByRole("button", { name: /^Save Hardscape/ }).click();
		await saved(page, "Hardscape");
		const site = await context.newPage();
		await site.goto("/en");
		const value = await site.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--color-trade-hardscape").trim());
		expect(value.toLowerCase()).toBe("#123456");
		await site.close();
	});

	test("trades: an invalid colour is refused", async () => {
		await open(page, "/admin/trades");
		await page.getByLabel("Colour hex for Facades").fill("blue");
		await page.getByRole("button", { name: /^Save Facades/ }).click();
		await expect(card(page, "Facades").getByRole("alert")).toContainText("hex colour");
	});

	test("legal: a new section appears on the page", async () => {
		await open(page, "/admin/legal?doc=cookies");
		const sections = await page.getByRole("region", { name: /^Section \d+$/ }).count();
		const n = sections + 1;
		await page.getByRole("button", { name: "+ Add section" }).click();
		await page.getByLabel(`Section ${n} title (English)`).fill(`E2E section ${tag}`);
		await page.getByLabel(`Section ${n} title (Arabic)`).fill(`قسم ${tag}`);
		await page.getByLabel(`Section ${n} paragraph 1 (English)`).fill("E2E paragraph.");
		await page.getByLabel(`Section ${n} paragraph 1 (Arabic)`).fill("فقرة.");
		await page.getByRole("button", { name: "Save legal page" }).click();
		await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
		const site = await context.newPage();
		await site.goto("/en/legal/cookies");
		await expect(site.getByRole("heading", { name: `E2E section ${tag}` })).toBeVisible();
		await site.goto("/ar/legal/cookies");
		await expect(site.getByRole("heading", { name: `قسم ${tag}` })).toBeVisible();
		await site.close();
	});

	test("settings: contact details show on the site", async () => {
		await open(page, "/admin/settings");
		await page.getByLabel("Social handle").fill(`@e2e_${tag}`);
		await page.getByRole("button", { name: "Save contact details" }).click();
		await saved(page, "Contact details");
		const site = await context.newPage();
		await site.goto("/en/contact");
		await expect(site.getByText(`@e2e_${tag}`)).toBeVisible();
		await site.close();
	});

	test("settings: a bad email is refused", async () => {
		await open(page, "/admin/settings");
		await page.getByLabel(/^Email/).fill("not-an-email");
		await page.getByRole("button", { name: "Save contact details" }).click();
		await expect(card(page, "Contact details").getByRole("alert")).toContainText("email");
	});

	test("settings: contact-form recipients save and stay private", async () => {
		await open(page, "/admin/settings");
		await page.getByLabel("Send messages to").fill(`e2e-${tag}@example.com`);
		await page.getByRole("button", { name: "Save contact form" }).click();
		await saved(page, "Contact form");
		const { data } = await db.from("site_config").select("value, is_public").eq("key", "contactForm").single();
		expect(data).toMatchObject({ is_public: false, value: { to: [`e2e-${tag}@example.com`] } });
		expect((await anonClient().from("site_config").select("key").eq("key", "contactForm")).data).toEqual([]);
	});

	test("settings: a factory photo description reaches the page", async () => {
		await open(page, "/admin/settings");
		await page.getByLabel("Photo 1 description (English)").fill(`E2E factory photo ${tag}`);
		await page.getByRole("button", { name: "Save factory photos" }).click();
		await saved(page, "Factory page photos");
		const site = await context.newPage();
		await site.goto("/en/material-manufacturing");
		await expect(site.getByAltText(`E2E factory photo ${tag}`)).toBeVisible();
		await site.close();
	});

	test("settings: the portrait can be changed from the library", async () => {
		await open(page, "/admin/settings");
		await page.getByRole("button", { name: "Change portrait" }).click();
		const dialog = page.getByRole("dialog", { name: "Choose the portrait" });
		await dialog.getByLabel("Search photos").fill("BY1.jpeg");
		await dialog.getByRole("button", { name: "Choose BY1.jpeg" }).click();
		await page.getByRole("button", { name: "Save portrait" }).click();
		await saved(page, "Portrait");
		const site = await context.newPage();
		await site.goto("/en/aboutme");
		expect(decodeURIComponent((await site.locator("main img").first().getAttribute("src"))!)).toContain("BY1.jpeg");
		await site.close();
	});

	test("settings: a new place can be used by projects", async () => {
		await open(page, "/admin/settings");
		await page.getByRole("button", { name: "+ Add place" }).click();
		const n = (await page.getByLabel(/^Place \d+ key$/).count());
		await page.getByLabel(`Place ${n} key`).fill(`e2e-${tag}`);
		await page.getByLabel(`Place ${n} (English)`).fill(`E2E City ${tag}`);
		await page.getByLabel(`Place ${n} (Arabic)`).fill("مدينة");
		await page.getByRole("button", { name: "Save places" }).click();
		await saved(page, "Places");
		await open(page, "/admin/projects/KFU");
		await expect(page.getByLabel("Place").locator("option", { hasText: `E2E City ${tag}` })).toHaveCount(1);
	});

	test("settings: a place still used by a project cannot be removed", async () => {
		await open(page, "/admin/settings");
		// riyadh is used by several projects.
		const keys = page.getByLabel(/^Place \d+ key$/);
		const values = await keys.evaluateAll((inputs) => inputs.map((i) => (i as HTMLInputElement).value));
		const n = values.indexOf("riyadh") + 1;
		expect(n).toBeGreaterThan(0);
		await page.getByRole("button", { name: `Remove place ${n}`, exact: true }).click();
		await page.getByRole("button", { name: "Save places" }).click();
		await expect(card(page, "Places").getByRole("alert")).toContainText("use a place you removed");
	});

	test("media: upload a photo, then delete it; published photos cannot be deleted", async () => {
		await open(page, "/admin/media");
		await expect(page.getByTestId("media-23-1.jpg").getByRole("button", { name: /Delete/ })).toHaveCount(0);
		await expect(page.getByLabel("Upload photos")).toBeEnabled();
		await page.getByLabel("Upload photos").setInputFiles(png(`library-${tag}.png`));
		await expect(page.getByRole("status").filter({ hasText: "Uploaded:" })).toBeVisible();
		const uploaded = (await page.getByRole("status").filter({ hasText: "Uploaded:" }).textContent())!.replace("Uploaded:", "").trim();
		expect(uploaded).toMatch(new RegExp(`^uploads/.+library-${tag}\\.png$`));

		await page.reload();
		await page.getByLabel("Show").selectOption("uploads");
		const item = page.getByTestId(`media-${uploaded}`);
		await expect(item).toBeVisible();
		await item.getByRole("button", { name: `Delete ${uploaded}` }).click();
		await item.getByRole("button", { name: "Delete for good" }).click();
		await expect(page.getByRole("status").filter({ hasText: `Deleted ${uploaded}.` })).toBeVisible();
		expect((await db.from("site_media").select("path").eq("path", uploaded)).data).toEqual([]);
		const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media/${uploaded}`, { method: "HEAD" });
		expect(res.status).toBeGreaterThanOrEqual(400);
	});

	test("account: change the password, sign out, sign in with the new one", async () => {
		const admin = readAdmin();
		const next = `New-pass-${tag}-${randomBytes(6).toString("hex")}`;
		await open(page, "/admin/settings");
		await page.getByLabel("New password", { exact: true }).fill(next);
		await page.getByLabel("Repeat new password").fill(next);
		await page.getByRole("button", { name: "Change password" }).click();
		await saved(page, "Your password", "Password changed.");

		await page.getByRole("button", { name: "Sign out" }).click();
		await expect(page).toHaveURL(/\/admin\/login$/);
		await open(page, "/admin");
		await expect(page).toHaveURL(/\/admin\/login$/);

		await signIn(page, admin.email, admin.password);
		await expect(formAlert(page)).toBeVisible();
		await signIn(page, admin.email, next);
		await expect(page.getByRole("heading", { level: 1, name: "Management" })).toBeVisible();

		// Later spec files sign in with the original password.
		const { error } = await db.auth.admin.updateUserById(admin.id, { password: admin.password });
		expect(error).toBeNull();
	});
});
