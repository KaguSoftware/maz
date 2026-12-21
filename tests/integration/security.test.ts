import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PNG_1PX, anonClient, createTestUser, serviceClient, type TestUser } from "../support/supabase";

const SITE_TABLES = ["site_projects", "site_project_images", "site_trades", "site_text", "site_config", "site_factory_photos", "site_media"] as const;
const LEGACY_TABLES = ["projects", "project_images", "categories", "translations", "page_sections", "site_settings", "media"] as const;

const service = serviceClient();
const tag = randomBytes(4).toString("hex");
const draftId = `it-draft-${tag}`;

let user: TestUser;
let admin: TestUser;

beforeAll(async () => {
	[user, admin] = await Promise.all([createTestUser(false, "it-user"), createTestUser(true, "it-admin")]);
	// A draft project, to check visitors cannot see it.
	const { error } = await service.from("site_projects").insert({ id: draftId, position: 9999, trade: "Hardscape", name_en: "Draft", name_ar: "مسودة", published: false });
	if (error) throw error;
	await service.from("site_project_images").insert({ project_id: draftId, position: 1, path: "23-1.jpg" });
});

afterAll(async () => {
	await service.from("site_projects").delete().like("id", `it-%-${tag}`);
	await Promise.all([user?.remove(), admin?.remove()]);
});

describe("visitors (publishable key)", () => {
	const anon = anonClient();

	it("read published content", async () => {
		const { data, error } = await anon.from("site_projects").select("id").eq("published", true);
		expect(error).toBeNull();
		expect(data!.length).toBeGreaterThanOrEqual(14);
		for (const table of ["site_trades", "site_text", "site_factory_photos", "site_media"]) {
			const { count, error: e } = await anon.from(table).select("*", { count: "exact", head: true });
			expect(e, table).toBeNull();
			expect(count, table).toBeGreaterThan(0);
		}
	});

	it("never see draft projects or their photos", async () => {
		const { data } = await anon.from("site_projects").select("id").eq("id", draftId);
		expect(data).toEqual([]);
		const { data: imgs } = await anon.from("site_project_images").select("path").eq("project_id", draftId);
		expect(imgs).toEqual([]);
	});

	it("never see the private contact-form settings, new or published", async () => {
		const { data } = await anon.from("site_config").select("key");
		expect(data!.map((r) => r.key)).not.toContain("contactForm");
		const { data: legacy } = await anon.from("site_settings").select("key");
		expect(legacy!.map((r) => r.key)).not.toContain("contactForm");
	});

	it("cannot see who the admins are", async () => {
		const { data } = await anon.from("admins").select("user_id");
		expect(data ?? []).toEqual([]);
	});

	it.each(SITE_TABLES)("cannot insert into %s", async (table) => {
		const { error } = await anon.from(table).insert({ key: `x-${tag}` } as never);
		expect(error).not.toBeNull();
	});

	it("cannot change or delete content", async () => {
		const before = await service.from("site_text").select("en").eq("key", "home.intro.title").single();
		await anon.from("site_text").update({ en: "hacked" }).eq("key", "home.intro.title");
		await anon.from("site_projects").delete().eq("id", "KFU");
		await anon.from("site_config").update({ value: {} }).eq("key", "site");
		const after = await service.from("site_text").select("en").eq("key", "home.intro.title").single();
		expect(after.data!.en).toBe(before.data!.en);
		expect((await service.from("site_projects").select("id").eq("id", "KFU")).data).toHaveLength(1);
		expect((await service.from("site_config").select("value").eq("key", "site").single()).data!.value).toHaveProperty("email");
	});

	it.each(LEGACY_TABLES)("cannot write to the published-site table %s", async (table) => {
		const { error } = await anon.from(table).insert({} as never);
		expect(error).not.toBeNull();
	});

	it.each([
		["set_project_images", { p_project_id: "KFU", p_paths: [] }],
		["reorder_projects", { p_ids: [] }],
		["set_wall", { p_ids: [] }],
		["set_grid", { p_ids: [] }],
		["set_featured", { p_ids: [] }],
		["set_factory_photos", { p_photos: [] }],
		["replace_translations", { p_prefix: "home.", p_rows: [] }],
		["is_admin", {}],
	])("cannot call %s", async (fn, args) => {
		const { error } = await anon.rpc(fn, args);
		expect(error).not.toBeNull();
	});

	it("cannot upload to or delete from the media bucket", async () => {
		const { error } = await anon.storage.from("media").upload(`uploads/it-${tag}.png`, PNG_1PX, { contentType: "image/png" });
		expect(error).not.toBeNull();
		const { data } = await anon.storage.from("media").remove(["23-1.jpg"]);
		expect(data ?? []).toEqual([]);
		const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media/23-1.jpg`, { method: "HEAD" });
		expect(res.ok).toBe(true);
	});
});

describe("signed-in users who are not admins", () => {
	it("are not admins", async () => {
		const { data } = await user.client.rpc("is_admin");
		expect(data).toBe(false);
	});

	it("cannot write content, call list functions or upload", async () => {
		const before = (await service.from("site_text").select("en").eq("key", "home.intro.title").single()).data!.en;
		await user.client.from("site_text").update({ en: "hacked" }).eq("key", "home.intro.title");
		expect((await service.from("site_text").select("en").eq("key", "home.intro.title").single()).data!.en).toBe(before);

		const { error: insertError } = await user.client.from("site_projects").insert({ id: `it-x-${tag}`, position: 1, trade: "Hardscape" });
		expect(insertError).not.toBeNull();

		await user.client.rpc("replace_translations", { p_prefix: "home.", p_rows: [] });
		const { count } = await service.from("site_text").select("*", { count: "exact", head: true }).like("key", "home.%");
		expect(count).toBeGreaterThan(0);

		const { error: uploadError } = await user.client.storage.from("media").upload(`uploads/it-${tag}.png`, PNG_1PX, { contentType: "image/png" });
		expect(uploadError).not.toBeNull();
	});

	it("cannot read drafts or private settings", async () => {
		expect((await user.client.from("site_projects").select("id").eq("id", draftId)).data).toEqual([]);
		expect((await user.client.from("site_config").select("key").eq("key", "contactForm")).data).toEqual([]);
	});

	it("cannot make themselves admin", async () => {
		const { error } = await user.client.from("admins").insert({ user_id: user.id });
		expect(error).not.toBeNull();
	});
});

describe("admins", () => {
	const id = `it-admin-${tag}`;

	it("are admins", async () => {
		expect((await admin.client.rpc("is_admin")).data).toBe(true);
	});

	it("see drafts and private settings", async () => {
		expect((await admin.client.from("site_projects").select("id").eq("id", draftId)).data).toHaveLength(1);
		expect((await admin.client.from("site_config").select("key").eq("key", "contactForm")).data).toHaveLength(1);
	});

	it("create, edit, fill, reorder and delete a project", async () => {
		const db = admin.client;
		expect((await db.from("site_projects").insert({ id, position: 9998, trade: "Facades", name_en: "IT", name_ar: "اختبار", published: false })).error).toBeNull();
		expect((await db.rpc("set_project_images", { p_project_id: id, p_paths: ["SQ1.jpeg", "SQ2.jpeg"] })).error).toBeNull();
		const { data: imgs } = await db.from("site_project_images").select("position, path").eq("project_id", id).order("position");
		expect(imgs).toEqual([
			{ position: 1, path: "SQ1.jpeg" },
			{ position: 2, path: "SQ2.jpeg" },
		]);
		// Reordering replaces the list atomically.
		expect((await db.rpc("set_project_images", { p_project_id: id, p_paths: ["SQ2.jpeg", "SQ1.jpeg"] })).error).toBeNull();
		expect((await db.from("site_project_images").select("path").eq("project_id", id).order("position")).data!.map((r) => r.path)).toEqual(["SQ2.jpeg", "SQ1.jpeg"]);

		// A photo that is not in the library is refused.
		expect((await db.rpc("set_project_images", { p_project_id: id, p_paths: ["does-not-exist.jpg"] })).error).not.toBeNull();

		expect((await db.from("site_projects").update({ published: true, name_en: "IT 2" }).eq("id", id)).error).toBeNull();
		expect((await anonClient().from("site_projects").select("name_en").eq("id", id)).data).toEqual([{ name_en: "IT 2" }]);

		// Renaming cascades to the gallery.
		const renamed = `${id}-r`;
		expect((await db.from("site_projects").update({ id: renamed }).eq("id", id)).error).toBeNull();
		expect((await db.from("site_project_images").select("path").eq("project_id", renamed)).data).toHaveLength(2);

		expect((await db.from("site_projects").delete().eq("id", renamed)).error).toBeNull();
		expect((await service.from("site_project_images").select("path").eq("project_id", renamed)).data).toEqual([]);
	});

	it("reject invalid data at the database level", async () => {
		const db = admin.client;
		expect((await db.from("site_projects").insert({ id: "bad id!", position: 1, trade: "Hardscape" })).error).not.toBeNull();
		expect((await db.from("site_projects").insert({ id: `it-t-${tag}`, position: 1, trade: "Gardening" })).error).not.toBeNull();
		expect((await db.from("site_trades").update({ color: "red" }).eq("key", "Hardscape")).error).not.toBeNull();
		expect((await db.from("site_text").update({ source: "other" }).eq("key", "home.intro.title")).error).not.toBeNull();
	});

	it("upload to and delete from the media bucket", async () => {
		const path = `uploads/it-${tag}.png`;
		const { error } = await admin.client.storage.from("media").upload(path, PNG_1PX, { contentType: "image/png" });
		expect(error).toBeNull();
		const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media/${path}`);
		expect(Buffer.from(await res.arrayBuffer()).equals(PNG_1PX)).toBe(true);
		const { data } = await admin.client.storage.from("media").remove([path]);
		expect(data).toHaveLength(1);
	});

	it("replace a list of texts atomically and only under the prefix", async () => {
		const prefix = `it.${tag}.`;
		await service.from("site_text").insert([
			{ key: `${prefix}a`, en: "a", ar: "أ", source: "redesign" },
			{ key: `it.${tag}x.keep`, en: "k", ar: "ك", source: "redesign" },
		]);
		try {
			expect((await admin.client.rpc("replace_translations", { p_prefix: prefix, p_rows: [{ key: `${prefix}b`, en: "b", ar: "ب" }] })).error).toBeNull();
			const { data } = await service.from("site_text").select("key, source").like("key", `it.${tag}%`).order("key");
			expect(data).toEqual([
				{ key: `${prefix}b`, source: "edited" },
				{ key: `it.${tag}x.keep`, source: "redesign" },
			]);
		} finally {
			await service.from("site_text").delete().like("key", `it.${tag}%`);
		}
	});

	it("cannot write to the published-site tables either", async () => {
		const before = await service.from("translations").select("en").eq("key", "Hero.title").single();
		await admin.client.from("translations").update({ en: "changed" }).eq("key", "Hero.title");
		expect((await service.from("translations").select("en").eq("key", "Hero.title").single()).data).toEqual(before.data);
	});
});

describe("management records (private business data)", () => {
	const MGMT_TABLES = [
		"mgmt_clients", "mgmt_suppliers", "mgmt_workers", "mgmt_jobs", "mgmt_quotes", "mgmt_job_events", "mgmt_variations",
		"mgmt_milestones", "mgmt_receipts", "mgmt_materials", "mgmt_expenses", "mgmt_work_logs", "mgmt_worker_payments",
	] as const;
	let clientId: number;
	let jobId: number;

	beforeAll(async () => {
		const { data: client, error } = await service.from("mgmt_clients").insert({ name: `IT client ${tag}` }).select("id").single();
		if (error) throw error;
		clientId = client.id;
		const { data: job, error: e } = await service.from("mgmt_jobs").insert({ title: `IT job ${tag}`, client_id: clientId, contract_value: 1000 }).select("id").single();
		if (e) throw e;
		jobId = job.id;
	});

	afterAll(async () => {
		await service.from("mgmt_receipts").delete().eq("job_id", jobId);
		await service.from("mgmt_jobs").delete().eq("id", jobId);
		await service.from("mgmt_clients").delete().eq("id", clientId);
	});

	it.each(MGMT_TABLES)("visitors can neither read nor write %s", async (table) => {
		const anon = anonClient();
		const { data } = await anon.from(table).select("*").limit(1);
		expect(data ?? []).toEqual([]);
		expect((await anon.from(table).insert({} as never)).error).not.toBeNull();
	});

	it("signed-in non-admins cannot read or change them", async () => {
		expect((await user.client.from("mgmt_jobs").select("id").eq("id", jobId)).data).toEqual([]);
		expect((await user.client.from("mgmt_clients").select("id")).data).toEqual([]);
		await user.client.from("mgmt_jobs").update({ contract_value: 1 }).eq("id", jobId);
		expect((await service.from("mgmt_jobs").select("contract_value").eq("id", jobId).single()).data!.contract_value).toBe(1000);
		expect((await user.client.from("mgmt_receipts").insert({ job_id: jobId, amount: 5 })).error).not.toBeNull();
	});

	it("mgmt_read: visitors cannot call it, non-admins get nothing, admins get the job's records in one call", async () => {
		expect((await anonClient().rpc("mgmt_read", { p_tables: ["mgmt_jobs"] })).error).not.toBeNull();
		const { data: none } = await user.client.rpc("mgmt_read", { p_tables: ["mgmt_jobs", "mgmt_clients"] });
		expect(none).toEqual({ mgmt_jobs: [], mgmt_clients: [] });
		const { data, error } = await admin.client.rpc("mgmt_read", { p_tables: ["mgmt_jobs", "mgmt_receipts"], p_job_id: jobId });
		expect(error).toBeNull();
		expect(data.mgmt_jobs).toHaveLength(1);
		expect(data.mgmt_jobs[0]).toMatchObject({ id: jobId, contract_value: 1000 });
		expect((await admin.client.rpc("mgmt_read", { p_tables: ["admins"] })).error).not.toBeNull();
	});

	it("triggers: a quote moves its job along; days are priced from the worker's rate", async () => {
		const db = admin.client;
		const { data: lead } = await db.from("mgmt_jobs").insert({ title: `IT lead ${tag}` }).select("id").single();
		try {
			await db.from("mgmt_quotes").insert({ job_id: lead!.id, status: "sent", amount: 500 });
			expect((await db.from("mgmt_jobs").select("status").eq("id", lead!.id).single()).data!.status).toBe("quoted");
			await db.from("mgmt_quotes").update({ status: "accepted" }).eq("job_id", lead!.id);
			expect((await db.from("mgmt_jobs").select("status, contract_value").eq("id", lead!.id).single()).data).toEqual({ status: "won", contract_value: 500 });

			const { data: w } = await db.from("mgmt_workers").insert({ name: `IT worker ${tag}`, pay_basis: "monthly", rate: 3000 }).select("id").single();
			const { data: log, error } = await db.from("mgmt_work_logs").insert({ worker_id: w!.id, days: 2 }).select("amount").single();
			expect(error).toBeNull();
			expect(log!.amount).toBe(200);
			await db.from("mgmt_workers").update({ pay_basis: "fixed" }).eq("id", w!.id);
			const refused = await db.from("mgmt_work_logs").insert({ worker_id: w!.id, days: 1 });
			expect(refused.error?.message).toContain("fixed price");
			await service.from("mgmt_work_logs").delete().eq("worker_id", w!.id);
			await service.from("mgmt_workers").delete().eq("id", w!.id);
		} finally {
			await service.from("mgmt_jobs").delete().eq("id", lead!.id);
		}
	});

	it("admins read and write them; a job with payments cannot be deleted", async () => {
		const db = admin.client;
		expect((await db.from("mgmt_jobs").select("id").eq("id", jobId)).data).toHaveLength(1);
		expect((await db.from("mgmt_receipts").insert({ job_id: jobId, amount: 250 })).error).toBeNull();
		const { error } = await db.from("mgmt_jobs").delete().eq("id", jobId);
		expect(error?.code).toBe("23503");
		expect((await db.from("mgmt_receipts").insert({ job_id: jobId, amount: -5 })).error).not.toBeNull();
		expect((await db.from("mgmt_jobs").update({ status: "maybe" }).eq("id", jobId)).error).not.toBeNull();
	});
});
