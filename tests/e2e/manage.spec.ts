import { randomBytes } from "node:crypto";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { serviceClient } from "../support/supabase";
import { readAdmin } from "./state";

const tag = randomBytes(3).toString("hex");
const db = serviceClient();
const CLIENT = `E2E Client ${tag}`;
const JOB = `E2E Villa ${tag}`;
const MATERIAL = `E2E Limestone ${tag}`;
const WORKER = `E2E Mason ${tag}`;
const SUPPLIER = `E2E Quarry ${tag}`;

/** Server actions (saves) still in flight per page. Forms here are optimistic: a new row shows before its save is done. */
const inflight = new WeakMap<Page, Set<object>>();
function trackSaves(page: Page) {
	const pending = new Set<object>();
	inflight.set(page, pending);
	page.on("request", (r) => r.method() === "POST" && r.headers()["next-action"] && pending.add(r));
	page.on("requestfinished", (r) => pending.delete(r));
	page.on("requestfailed", (r) => pending.delete(r));
}

/** Opens a page once earlier saves have finished, as a person does after the form confirms. */
async function open(page: Page, path: string) {
	await expect.poll(() => inflight.get(page)?.size ?? 0, { timeout: 30_000 }).toBe(0);
	await page.goto(path);
	await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
	await page.waitForLoadState("networkidle");
}

const form = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
const section = (page: Page, title: string) => page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: title, exact: true }) });
const stat = (page: Page, label: string) => page.locator("li").filter({ has: page.getByText(label, { exact: true }) });

/** Removes everything this run created, children first (money records block deleting their parents). */
async function cleanUp() {
	const { data: jobs } = await db.from("mgmt_jobs").select("id").like("title", `%${tag}%`);
	const jobIds = (jobs ?? []).map((j) => j.id);
	const { data: workers } = await db.from("mgmt_workers").select("id").like("name", `%${tag}%`);
	const workerIds = (workers ?? []).map((w) => w.id);
	if (workerIds.length) {
		await db.from("mgmt_work_logs").delete().in("worker_id", workerIds);
		await db.from("mgmt_worker_payments").delete().in("worker_id", workerIds);
		await db.from("mgmt_workers").delete().in("id", workerIds);
	}
	if (jobIds.length) {
		for (const t of ["mgmt_receipts", "mgmt_expenses", "mgmt_work_logs"]) await db.from(t).delete().in("job_id", jobIds);
		await db.from("mgmt_jobs").delete().in("id", jobIds);
	}
	await db.from("mgmt_expenses").delete().like("description", `%${tag}%`);
	await db.from("mgmt_materials").delete().like("name", `%${tag}%`);
	await db.from("mgmt_suppliers").delete().like("name", `%${tag}%`);
	await db.from("mgmt_clients").delete().like("name", `%${tag}%`);
}

test.describe("management", () => {
	test.describe.configure({ mode: "serial" });

	let context: BrowserContext;
	let page: Page;
	let jobUrl = "";

	test.beforeAll(async ({ browser }) => {
		context = await browser.newContext();
		page = await context.newPage();
		trackSaves(page);
		const admin = readAdmin();
		await open(page, "/admin/login");
		await page.getByLabel("Email").fill(admin.email);
		await page.getByLabel("Password").fill(admin.password);
		await page.getByRole("button", { name: "Sign in" }).click();
		await expect(page.getByRole("heading", { level: 1, name: "Management" })).toBeVisible();
	});

	test.afterAll(async () => {
		await context.close();
		await cleanUp();
	});

	test("Management and Website are separate panels, switched at the top of the sidebar", async () => {
		await open(page, "/admin/manage");
		const sections = page.getByRole("navigation", { name: "Admin sections" });
		await expect(sections.getByRole("link", { name: "Management" })).toHaveAttribute("aria-current", "true");
		await expect(page.getByRole("navigation", { name: "Management" }).getByRole("link")).toHaveCount(9);
		await expect(page.getByRole("link", { name: "Projects", exact: true })).toHaveCount(0);

		await sections.getByRole("link", { name: "Website" }).click();
		await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
		await expect(page.getByRole("navigation", { name: "Website" }).getByRole("link", { name: "Projects", exact: true })).toBeVisible();
		await expect(page.getByRole("link", { name: "Jobs", exact: true })).toHaveCount(0);
	});

	test("a failed save reopens the form with what was typed and the reason", async () => {
		await open(page, "/admin/manage/expenses");
		await page.getByRole("button", { name: "+ Add expense" }).click();
		const f = form(page, "New expense");
		await f.getByLabel("What for").fill(`Too much paid ${tag}`);
		await f.getByLabel("Amount").fill("100");
		await f.getByLabel("Paid so far").fill("150");
		await f.getByRole("button", { name: "Add expense" }).click();
		await expect(form(page, "New expense").getByRole("alert")).toContainText("Paid is more than the amount");
		await expect(form(page, "New expense").getByLabel("What for")).toHaveValue(`Too much paid ${tag}`);
		await expect(page.getByRole("cell", { name: `Too much paid ${tag}` })).toHaveCount(0);
	});

	test("every management page opens", async () => {
		for (const [path, heading] of [
			["/admin/manage", "Management"],
			["/admin/manage/jobs", "Jobs"],
			["/admin/manage/quotes", "Quotes"],
			["/admin/manage/payments", "Client payments"],
			["/admin/manage/expenses", "Expenses & purchases"],
			["/admin/manage/workers", "Workers & wages"],
			["/admin/manage/clients", "Clients"],
			["/admin/manage/suppliers", "Suppliers & vendors"],
			["/admin/manage/materials", "Material prices"],
		]) {
			await open(page, path);
			await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
		}
	});

	test("set up a client, a supplier and a material price", async () => {
		await open(page, "/admin/manage/clients");
		await page.getByRole("button", { name: "+ Add client" }).click();
		await form(page, "New client").getByLabel("Name").fill(CLIENT);
		await form(page, "New client").getByLabel("Phone / WhatsApp").fill("+966 500 000 000");
		await form(page, "New client").getByRole("button", { name: "Add client" }).click();
		await expect(page.getByRole("cell", { name: CLIENT })).toBeVisible();

		await open(page, "/admin/manage/suppliers");
		await page.getByRole("button", { name: "+ Add supplier" }).click();
		await form(page, "New supplier").getByLabel("Name").fill(SUPPLIER);
		await form(page, "New supplier").getByRole("button", { name: "Add supplier" }).click();
		await expect(page.getByRole("cell", { name: SUPPLIER })).toBeVisible();

		await open(page, "/admin/manage/materials");
		await page.getByRole("button", { name: "+ Add material" }).click();
		const f = form(page, "New material");
		await f.getByLabel("Material").fill(MATERIAL);
		await f.getByLabel("Price per unit").fill("100");
		await f.getByLabel("Supplier").selectOption({ label: SUPPLIER });
		await f.getByRole("button", { name: "Add material" }).click();
		await expect(page.getByRole("cell", { name: MATERIAL })).toBeVisible();
	});

	test("a new job opens its own page", async () => {
		await open(page, "/admin/manage/jobs?new=1");
		const f = form(page, "New job");
		await f.getByLabel("Job").fill(JOB);
		await f.getByLabel("Client").selectOption({ label: CLIENT });
		await f.getByRole("button", { name: "Add job" }).click();
		await expect(page.getByRole("heading", { level: 1, name: JOB })).toBeVisible();
		await expect(page).toHaveURL(/\/admin\/manage\/jobs\/\d+$/);
		jobUrl = new URL(page.url()).pathname;
	});

	test("pricing from the price list, sending and accepting a quote moves the job to Won", async () => {
		const quotes = section(page, "Quotes");
		await quotes.getByRole("button", { name: "+ Add quote" }).click();
		const f = form(page, "New quote");
		await f.getByLabel("Quote number").fill(`Q-${tag}`);
		await f.getByLabel("Status").selectOption("sent");
		await f.getByLabel("Add an item from the price list").selectOption({ label: `${MATERIAL} · SAR 100.00/m²` });
		await f.getByLabel("Item 1 quantity").fill("50");
		await expect(f.getByText("SAR 5,000.00").first()).toBeVisible();
		await f.getByRole("button", { name: "Add quote" }).click();
		await expect(quotes.getByRole("cell", { name: `Q-${tag}` })).toBeVisible();
		await expect(page.locator("header").getByText("Price sent")).toBeVisible();

		await quotes.getByRole("button", { name: /^Edit quote/ }).click();
		await form(page, "Edit quote").getByLabel("Status").selectOption("accepted");
		await form(page, "Edit quote").getByRole("button", { name: "Save" }).click();
		await expect(page.locator("header").getByText("Won, not started")).toBeVisible();
		await expect(stat(page, "Contract total")).toContainText("SAR 5,000.00");
	});

	test("a scheduled payment falls due, and recording it settles it", async () => {
		const payments = section(page, "Payments from the client");
		await payments.getByRole("button", { name: "+ Add scheduled payment" }).click();
		const ms = form(page, "New scheduled payment");
		await ms.getByLabel("Payment").fill("Advance 40%");
		await ms.getByLabel("Amount").fill("2000");
		await ms.getByLabel("Due on").fill("2020-01-01");
		await ms.getByRole("button", { name: "Add scheduled payment" }).click();
		await expect(stat(page, "Still to collect")).toContainText("SAR 2,000.00 due now");

		await payments.getByRole("button", { name: "+ Record a payment" }).click();
		const r = form(page, "New payment");
		await r.getByLabel("Amount").fill("2,000");
		await r.getByRole("button", { name: "Add payment" }).click();
		await expect(stat(page, "Received")).toContainText("SAR 2,000.00");
		await expect(stat(page, "Still to collect")).toContainText("SAR 3,000.00");
		await expect(payments.getByText("✓ Paid")).toBeVisible();
	});

	test("purchases and labour are costs; days are priced from the worker's rate", async () => {
		const costs = section(page, "Costs");
		await costs.getByRole("button", { name: "+ Add expense" }).click();
		const e = form(page, "New expense");
		await e.getByLabel("What for").fill(`Stone delivery ${tag}`);
		await e.getByLabel("Supplier / vendor").selectOption({ label: SUPPLIER });
		await e.getByLabel("Amount").fill("1000");
		await e.getByLabel("Paid so far").fill("400");
		await e.getByRole("button", { name: "Add expense" }).click();
		await expect(stat(page, "Profit")).toContainText("SAR 4,000.00");
		await expect(stat(page, "Profit")).toContainText("SAR 600.00 unpaid");

		await open(page, "/admin/manage/workers");
		await section(page, "Workers").getByRole("button", { name: "+ Add worker" }).click();
		const w = form(page, "New worker");
		await w.getByLabel("Name").fill(WORKER);
		await w.getByLabel("Rate").fill("200");
		await w.getByRole("button", { name: "Add worker" }).click();
		await expect(page.getByRole("link", { name: WORKER })).toBeVisible();

		await page.getByRole("link", { name: WORKER }).click();
		await expect(page.getByRole("heading", { level: 1, name: WORKER })).toBeVisible();
		await section(page, "Days worked").getByRole("button", { name: "+ Log days" }).click();
		const log = form(page, "New work entry");
		await log.getByLabel("Job").selectOption({ label: `${JOB} (${CLIENT})` });
		await log.getByLabel("Days").fill("1.5");
		await log.getByRole("button", { name: "Add work entry" }).click();
		await expect(stat(page, "Owed to them")).toContainText("SAR 300.00");

		await section(page, "Wages paid").getByRole("button", { name: "+ Pay wages" }).click();
		await form(page, "New wage payment").getByLabel("Amount").fill("300");
		await form(page, "New wage payment").getByRole("button", { name: "Add wage payment" }).click();
		await expect(stat(page, "Owed to them")).toContainText("SAR 0.00");

		await open(page, jobUrl);
		await expect(stat(page, "Profit")).toContainText("SAR 3,700.00");
	});

	test("a job with money recorded against it cannot be deleted", async () => {
		const details = section(page, "Details");
		await details.getByRole("button", { name: "Delete" }).click();
		await details.getByRole("button", { name: "Yes, delete" }).click();
		await expect(details.getByRole("alert")).toContainText("still has payments received, expenses or work entries");
		await expect(page).toHaveURL(new RegExp(`${jobUrl}$`));
	});

	test("the dashboard and the payments page add it up", async () => {
		await open(page, "/admin/manage");
		await expect(section(page, "Active jobs").getByRole("link", { name: JOB })).toBeVisible();
		await open(page, "/admin/manage/payments");
		const row = section(page, "Remaining payments").getByRole("row").filter({ hasText: JOB });
		await expect(row).toContainText("SAR 3,000.00");
	});

	test("the quote prints on the letterhead", async () => {
		await open(page, "/admin/manage/quotes");
		const row = page.getByRole("row").filter({ hasText: `Q-${tag}` });
		await expect(row.getByText("Accepted")).toBeVisible();
		await row.getByRole("link", { name: "Print" }).click();
		await expect(page.getByText(MATERIAL)).toBeVisible();
		await expect(page.getByText("SAR 5,000.00")).toBeVisible();
		await expect(page.getByRole("button", { name: "Print / save as PDF" })).toBeVisible();
	});
});
