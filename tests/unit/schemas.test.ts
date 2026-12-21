import { describe, expect, it } from "vitest";
import {
	contactFormSettingsSchema,
	factoryPhotosSchema,
	firstIssue,
	gallerySchema,
	legalDocSchema,
	mediaPathSchema,
	mediaUploadSchema,
	placesSchema,
	projectIdSchema,
	projectSchema,
	siteInfoSchema,
	textKeySchema,
	textRowsSchema,
	tradeOrderSchema,
	tradeSchema,
	uploadPath,
} from "@/src/lib/admin/schemas";
import { contactFormSchema } from "@/src/lib/schemas";

const validProject = {
	id: "KFU",
	trade: "Hardscape",
	place: "riyadh",
	published: true,
	tile_size: "big",
	name_en: "King Faisal University",
	name_ar: "جامعة الملك فيصل",
	scope_en: "",
	scope_ar: "",
	details_en: "",
	details_ar: "",
	cover_alt_en: "",
	cover_alt_ar: "",
};

describe("projectSchema", () => {
	it("accepts a valid project and turns an empty place into null", () => {
		expect(projectSchema.parse(validProject).place).toBe("riyadh");
		expect(projectSchema.parse({ ...validProject, place: "" }).place).toBeNull();
	});

	it.each([
		["id with a space", { id: "K F U" }],
		["id with a slash", { id: "a/b" }],
		["empty id", { id: "" }],
		["unknown trade", { trade: "Gardening" }],
		["unknown tile size", { tile_size: "huge" }],
		["missing English name", { name_en: "  " }],
		["missing Arabic name", { name_ar: "" }],
		["bad place key", { place: "Riyadh City" }],
		["too long details", { details_en: "x".repeat(5001) }],
	])("rejects %s", (_, patch) => {
		expect(projectSchema.safeParse({ ...validProject, ...patch }).success).toBe(false);
	});

	it("allows the ids already used on the site", () => {
		for (const id of ["KFU", "TTP", "renoV2", "BackYard", "RF", "e2e-test_1"]) expect(projectIdSchema.safeParse(id).success).toBe(true);
	});
});

describe("media paths and uploads", () => {
	it("rejects absolute, traversal and backslash paths", () => {
		for (const p of ["/a.jpg", "../a.jpg", "a/../../b.jpg", "a\\b.jpg", ""]) expect(mediaPathSchema.safeParse(p).success).toBe(false);
		for (const p of ["a.jpg", "uploads/x-1.webp", "kemaloriginal/image.png"]) expect(mediaPathSchema.safeParse(p).success).toBe(true);
	});

	it("only registers uploads under uploads/ with real metadata", () => {
		const ok = { path: "uploads/a.jpg", bytes: 10, sha256: "a".repeat(64), width: 10, height: 10 };
		expect(mediaUploadSchema.safeParse(ok).success).toBe(true);
		expect(mediaUploadSchema.safeParse({ ...ok, path: "IMG_1.jpg" }).success).toBe(false);
		expect(mediaUploadSchema.safeParse({ ...ok, bytes: 16 * 1024 * 1024 }).success).toBe(false);
		expect(mediaUploadSchema.safeParse({ ...ok, sha256: "xyz" }).success).toBe(false);
	});

	it("uploadPath makes a safe, unique-looking name under uploads/", () => {
		expect(uploadPath("My Photo (1).JPG", 0, "abc123")).toBe("uploads/0-abc123-My-Photo-1.jpg");
		expect(uploadPath("صورة.png", 36, "r")).toBe("uploads/10-r-image.png");
		expect(uploadPath("noext", 1, "r")).toBe("uploads/1-r-noext.jpg");
		expect(mediaUploadSchema.shape.path.safeParse(uploadPath("../../etc/passwd.png")).success).toBe(true);
	});

	it("gallery takes at most 200 distinct paths", () => {
		expect(gallerySchema.safeParse({ projectId: "KFU", paths: ["a.jpg"] }).success).toBe(true);
		expect(gallerySchema.safeParse({ projectId: "KFU", paths: Array(201).fill("a.jpg") }).success).toBe(false);
	});
});

describe("trades", () => {
	const trade = {
		key: "Hardscape",
		color: "#2BD576",
		hero_project_ids: ["KFU"],
		hero_images: [],
		name_en: "Hardscape",
		name_ar: "هاردسكيب",
		line_en: "",
		line_ar: "",
	};
	it("validates colour and names", () => {
		expect(tradeSchema.safeParse(trade).success).toBe(true);
		expect(tradeSchema.safeParse({ ...trade, color: "green" }).success).toBe(false);
		expect(tradeSchema.safeParse({ ...trade, color: "#2BD57" }).success).toBe(false);
		expect(tradeSchema.safeParse({ ...trade, name_ar: "" }).success).toBe(false);
	});
	it("order must list each of the five trades once", () => {
		expect(tradeOrderSchema.safeParse(["Hardscape", "FinishingDecor", "Facades", "RaisedFloor", "Renovation"]).success).toBe(true);
		expect(tradeOrderSchema.safeParse(["Hardscape", "Hardscape", "Facades", "RaisedFloor", "Renovation"]).success).toBe(false);
		expect(tradeOrderSchema.safeParse(["Hardscape"]).success).toBe(false);
	});
});

describe("text and legal", () => {
	it("text keys are dotted and safe", () => {
		expect(textKeySchema.safeParse("home.intro.title").success).toBe(true);
		expect(textKeySchema.safeParse("legal.docs.privacy.sections.0.body.1").success).toBe(true);
		expect(textKeySchema.safeParse("title").success).toBe(false);
		expect(textKeySchema.safeParse("a.b; drop table").success).toBe(false);
	});
	it("text rows need at least one row", () => {
		expect(textRowsSchema.safeParse([]).success).toBe(false);
		expect(textRowsSchema.safeParse([{ key: "a.b", en: "x", ar: "" }]).success).toBe(true);
	});
	it("legal documents are the three known ones, sections need titles", () => {
		const section = { title: { en: "T", ar: "ع" }, body: [], items: [], after: [] };
		expect(legalDocSchema.safeParse({ doc: "privacy", sections: [section] }).success).toBe(true);
		expect(legalDocSchema.safeParse({ doc: "other", sections: [] }).success).toBe(false);
		expect(legalDocSchema.safeParse({ doc: "terms", sections: [{ ...section, title: { en: "", ar: "ع" } }] }).success).toBe(false);
	});
});

describe("settings", () => {
	const site = {
		name: "Mohammed Azzam Ahdab",
		brand: "MAZ",
		phoneDisplay: "+966 504 413 053",
		phone: "+966 504 413 053",
		email: "mohazzama@gmail.com",
		mapUrl: "https://maps.app.goo.gl/2uM7ejbC2Vis1xb97",
		social: "@azzamahdab",
		licence: "4492011",
	};
	it("normalises the phone to digits", () => {
		expect(siteInfoSchema.parse(site).phone).toBe("966504413053");
	});
	it.each([
		["bad email", { email: "nope" }],
		["relative map link", { mapUrl: "maps/abc" }],
		["short phone", { phone: "123" }],
		["empty brand", { brand: "" }],
	])("rejects %s", (_, patch) => {
		expect(siteInfoSchema.safeParse({ ...site, ...patch }).success).toBe(false);
	});
	it("contact form needs valid recipients", () => {
		expect(contactFormSettingsSchema.safeParse({ to: ["a@b.co"], from: "Form <x@y.co>" }).success).toBe(true);
		expect(contactFormSettingsSchema.safeParse({ to: [], from: "x" }).success).toBe(false);
		expect(contactFormSettingsSchema.safeParse({ to: ["not-an-email"], from: "x" }).success).toBe(false);
	});
	it("factory photos are exactly four, each described", () => {
		const slot = { path: "a.jpg", alt_en: "a", alt_ar: "ب" };
		expect(factoryPhotosSchema.safeParse([slot, slot, slot, slot]).success).toBe(true);
		expect(factoryPhotosSchema.safeParse([slot, slot, slot]).success).toBe(false);
		expect(factoryPhotosSchema.safeParse([slot, slot, slot, { ...slot, alt_ar: "" }]).success).toBe(false);
	});
	it("places have unique lowercase keys", () => {
		expect(placesSchema.safeParse([{ key: "riyadh", en: "Riyadh", ar: "الرياض" }]).success).toBe(true);
		expect(placesSchema.safeParse([{ key: "Riyadh", en: "R", ar: "ر" }]).success).toBe(false);
		expect(placesSchema.safeParse([{ key: "a", en: "A", ar: "أ" }, { key: "a", en: "B", ar: "ب" }]).success).toBe(false);
	});
	it("firstIssue names the field", () => {
		const r = siteInfoSchema.safeParse({ ...site, email: "x" });
		expect(r.success).toBe(false);
		if (!r.success) expect(firstIssue(r.error)).toMatch(/^email: /);
	});
});

describe("public contact form schema", () => {
	it("validates and returns error keys", () => {
		expect(contactFormSchema.safeParse({ fullName: "Ali", email: "a@b.co", message: "Hello there!" }).success).toBe(true);
		const r = contactFormSchema.safeParse({ fullName: "A", email: "bad", message: "short" });
		expect(r.success).toBe(false);
		if (!r.success) expect(r.error.issues.map((i) => i.message).sort()).toEqual(["emailInvalid", "messageShort", "nameShort"]);
	});
});
