import { chromium } from "@playwright/test";
import { createTestUser, serviceClient } from "/Users/majedahdab/Developer/repos/maz/tests/support/supabase.ts";
const base = "http://localhost:3400";
const user = await createTestUser(true, "exp");
const name = `EXP supplier ${Date.now()}`;
const browser = await chromium.launch();
const page = await browser.newPage();
page.on("request", (r) => { if (!r.url().includes("_next/static") && !r.url().includes("_next/image")) console.log("REQ", Date.now() % 100000, r.method(), r.url().replace(base, ""), r.headers()["next-action"] ? "[action]" : "", r.headers()["rsc"] ? "[rsc]" : ""); });
try {
  await page.goto(base + "/admin/login");
  await page.getByLabel("Email").fill(user.email); await page.getByLabel("Password").fill(user.password);
  await page.locator("button[type=submit]").click(); await page.waitForURL(/\/admin(\/manage)?$/);
  await page.goto(base + "/admin/manage/materials", { waitUntil: "networkidle" });
  await page.goto(base + "/admin/manage/suppliers", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "+ Add supplier" }).click();
  await page.getByRole("group", { name: "New supplier", exact: true }).getByLabel("Name").fill(name);
  console.log("=== SAVE", Date.now() % 100000);
  await page.getByRole("group", { name: "New supplier", exact: true }).getByRole("button", { name: "Add supplier" }).click();
  await page.getByRole("cell", { name }).waitFor();
  console.log("=== CELL VISIBLE, opening materials", Date.now() % 100000);
  await page.goto(base + "/admin/manage/materials", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "+ Add material" }).click();
  console.log("materials has it:", (await page.locator("select option", { hasText: name }).count()) > 0);
} finally { await browser.close(); await serviceClient().from("mgmt_suppliers").delete().eq("name", name); await user.remove(); }
