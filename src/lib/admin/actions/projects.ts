"use server";

import { type ActionResult, asAdmin } from "@/src/lib/admin/auth";
import {
	type ProjectInput,
	firstIssue,
	gallerySchema,
	gridSchema,
	idListSchema,
	projectIdSchema,
	projectSchema,
} from "@/src/lib/admin/schemas";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { afterSave, check } from "./shared";

export async function createProject(input: ProjectInput): Promise<ActionResult<{ id: string }>> {
	return asAdmin(async ({ db }) => {
		const [lang, t] = await Promise.all([getLang(), getT()]);
		const parsed = projectSchema.safeParse(input);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		const values = parsed.data;

		const [{ data: taken }, { data: last }, { data: lastGrid }] = await Promise.all([
			db.from("site_projects").select("id").eq("id", values.id).maybeSingle(),
			db.from("site_projects").select("position").order("position", { ascending: false }).limit(1).maybeSingle(),
			db
				.from("site_projects")
				.select("grid_position")
				.not("grid_position", "is", null)
				.order("grid_position", { ascending: false })
				.limit(1)
				.maybeSingle(),
		]);
		if (taken) return { ok: false, error: t(`A project with the id "${values.id}" already exists.`, `يوجد مشروع بالمعرّف "${values.id}" بالفعل.`) };

		check(
			await db.from("site_projects").insert({
				...values,
				position: (last?.position ?? 0) + 1,
				grid_position: (lastGrid?.grid_position ?? 0) + 1,
			}),
			"create project",
		);
		afterSave();
		return { ok: true, data: { id: values.id } };
	});
}

export async function updateProject(originalId: string, input: ProjectInput): Promise<ActionResult<{ id: string }>> {
	return asAdmin(async ({ db }) => {
		const [lang, t] = await Promise.all([getLang(), getT()]);
		const original = projectIdSchema.safeParse(originalId);
		const parsed = projectSchema.safeParse(input);
		if (!original.success) return { ok: false, error: t("Unknown project.", "المشروع غير معروف.") };
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		const values = parsed.data;

		if (values.id !== original.data) {
			const { data: taken } = await db.from("site_projects").select("id").eq("id", values.id).maybeSingle();
			if (taken) return { ok: false, error: t(`A project with the id "${values.id}" already exists.`, `يوجد مشروع بالمعرّف "${values.id}" بالفعل.`) };
		}

		const { data: updated } = check(
			await db.from("site_projects").update(values).eq("id", original.data).select("id"),
			"update project",
		);
		if (!updated?.length) return { ok: false, error: t("This project no longer exists.", "لم يعد هذا المشروع موجودًا.") };

		// Renamed: home hero picks refer to projects by id.
		if (values.id !== original.data) {
			const { data: trades } = check(await db.from("site_trades").select("key, hero_project_ids"), "read trades");
			for (const trade of trades ?? []) {
				if (!trade.hero_project_ids.includes(original.data)) continue;
				check(
					await db
						.from("site_trades")
						.update({ hero_project_ids: trade.hero_project_ids.map((id: string) => (id === original.data ? values.id : id)) })
						.eq("key", trade.key),
					"update trade hero",
				);
			}
		}
		afterSave();
		return { ok: true, data: { id: values.id } };
	});
}

export async function deleteProject(id: string): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const t = await getT();
		const parsed = projectIdSchema.safeParse(id);
		if (!parsed.success) return { ok: false, error: t("Unknown project.", "المشروع غير معروف.") };

		// Take it out of the home hero picks first.
		const { data: trades } = check(await db.from("site_trades").select("key, hero_project_ids, hero_images"), "read trades");
		for (const trade of trades ?? []) {
			if (!trade.hero_project_ids.includes(parsed.data)) continue;
			const hero = trade.hero_project_ids.filter((h: string) => h !== parsed.data);
			check(
				await db
					.from("site_trades")
					.update({ hero_project_ids: hero, hero_images: trade.hero_project_ids[0] === parsed.data ? null : trade.hero_images })
					.eq("key", trade.key),
				"update trade hero",
			);
		}
		check(await db.from("site_projects").delete().eq("id", parsed.data), "delete project");
		afterSave();
		return { ok: true };
	});
}

export async function setPublished(id: string, published: boolean): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const t = await getT();
		const parsed = projectIdSchema.safeParse(id);
		if (!parsed.success) return { ok: false, error: t("Unknown project.", "المشروع غير معروف.") };
		if (published) {
			const { count } = await db
				.from("site_project_images")
				.select("*", { count: "exact", head: true })
				.eq("project_id", parsed.data);
			if (!count) return { ok: false, error: t("Add at least one photo before publishing: the first photo is the cover.", "أضف صورة واحدة على الأقل قبل النشر، فالصورة الأولى هي صورة الغلاف.") };
		}
		check(await db.from("site_projects").update({ published }).eq("id", parsed.data), "publish");
		afterSave();
		return { ok: true };
	});
}

export async function saveGallery(input: { projectId: string; paths: string[] }): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const [lang, t] = await Promise.all([getLang(), getT()]);
		const parsed = gallerySchema.safeParse(input);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		const { projectId, paths } = parsed.data;
		if (new Set(paths).size !== paths.length) return { ok: false, error: t("A photo is in the gallery twice.", "إحدى الصور مكررة في معرض الصور.") };

		const [{ data: project }, tradesResult] = await Promise.all([
			db.from("site_projects").select("published").eq("id", projectId).maybeSingle(),
			db.from("site_trades").select("key, hero_project_ids, hero_images"),
		]);
		if (!project) return { ok: false, error: t("This project no longer exists.", "لم يعد هذا المشروع موجودًا.") };
		if (project.published && paths.length === 0) {
			return { ok: false, error: t("A published project needs at least one photo. Unpublish it first.", "المشروع المنشور يحتاج إلى صورة واحدة على الأقل. ألغِ نشره أولًا.") };
		}
		check(await db.rpc("set_project_images", { p_project_id: projectId, p_paths: paths }), "save gallery");

		// Home hero photos of a single-project trade must come from this gallery.
		const { data: trades } = check(tradesResult, "read trades");
		for (const trade of trades ?? []) {
			if (trade.hero_project_ids[0] !== projectId || !trade.hero_images) continue;
			const kept = trade.hero_images.filter((p: string) => paths.includes(p));
			if (kept.length !== trade.hero_images.length) {
				check(
					await db.from("site_trades").update({ hero_images: kept.length ? kept : null }).eq("key", trade.key),
					"update trade hero images",
				);
			}
		}
		afterSave();
		return { ok: true };
	});
}

export async function reorderProjects(ids: string[]): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const lang = await getLang();
		const parsed = idListSchema.safeParse(ids);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		check(await db.rpc("reorder_projects", { p_ids: parsed.data }), "reorder projects");
		afterSave();
		return { ok: true };
	});
}

export async function saveWorkWall(ids: string[]): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const [lang, t] = await Promise.all([getLang(), getT()]);
		const parsed = idListSchema.safeParse(ids);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		if (new Set(parsed.data).size !== parsed.data.length) return { ok: false, error: t("A project is on the wall twice.", "أحد المشاريع مكرر على الجدار.") };
		check(await db.rpc("set_wall", { p_ids: parsed.data }), "save work wall");
		afterSave();
		return { ok: true };
	});
}

export async function saveGrid(rows: Array<{ id: string; size: string }>): Promise<ActionResult> {
	return asAdmin(async ({ db }) => {
		const lang = await getLang();
		const parsed = gridSchema.safeParse(rows);
		if (!parsed.success) return { ok: false, error: firstIssue(parsed.error, lang) };
		check(await db.rpc("set_grid", { p_ids: parsed.data.map((r) => r.id) }), "save grid order");
		const results = await Promise.all(
			parsed.data.map((r) => db.from("site_projects").update({ tile_size: r.size }).eq("id", r.id)),
		);
		results.forEach((r) => check(r, "save tile size"));
		afterSave();
		return { ok: true };
	});
}
