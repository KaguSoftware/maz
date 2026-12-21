import type { Metadata } from "next";
import { SettingsEditor } from "@/src/components/admin/SettingsEditor";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { getT } from "@/src/lib/admin/i18n-server";
import { places } from "@/src/lib/admin/labels";
import { loadConfig, loadFactoryPhotos, loadText } from "@/src/lib/admin/queries";
import type { SiteInfo } from "@/src/lib/content/types";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Settings & photos", "الإعدادات والصور") };
}

export default async function SettingsAdmin() {
	const { config, factory, text } = await withAdmin(async (db) => {
		const [config, factory, text] = await Promise.all([loadConfig(db), loadFactoryPhotos(db), loadText(db)]);
		return { config, factory, text };
	});
	const t = await getT();
	const site = (config.get("site") ?? {}) as Partial<SiteInfo>;
	const contact = (config.get("contactForm") ?? {}) as { to?: string[]; from?: string };
	const slots = [0, 1, 2, 3].map((i) => factory[i] ?? { path: "", alt_en: "", alt_ar: "" });

	return (
		<>
			<PageHeader
				title={t("Settings & photos", "الإعدادات والصور")}
				description={t("Contact details, the contact form, the portrait, the factory photos and places.", "بيانات التواصل ونموذج التواصل والصورة الشخصية وصور المصنع والأماكن.")}
			/>
			<SettingsEditor
				site={{
					name: site.name ?? "",
					brand: site.brand ?? "",
					phoneDisplay: site.phoneDisplay ?? "",
					phone: site.phone ?? "",
					email: site.email ?? "",
					mapUrl: site.mapUrl ?? "",
					social: site.social ?? "",
					licence: site.licence ?? "",
				}}
				contact={{ to: contact.to ?? [], from: contact.from ?? "" }}
				portrait={typeof config.get("portrait") === "string" ? (config.get("portrait") as string) : ""}
				factory={slots.map((s) => ({ path: s.path, alt_en: s.alt_en, alt_ar: s.alt_ar }))}
				places={places(text)}
			/>
		</>
	);
}
