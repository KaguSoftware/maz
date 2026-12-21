import type { Metadata } from "next";
import { RecordTable } from "@/src/components/admin/manage/RecordTable";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { getT } from "@/src/lib/admin/i18n-server";
import { loadManage, nameMap, options } from "@/src/lib/admin/manage/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Material prices", "أسعار المواد") };
}

export default async function MaterialsPage() {
	const { mgmt_materials: materials, mgmt_suppliers: suppliers } = await withAdmin((db) => loadManage(db, ["mgmt_materials", "mgmt_suppliers"]));
	const t = await getT();
	const supplierName = nameMap(suppliers, (s) => s.name);
	const categories = [...new Set(materials.map((m) => m.category).filter(Boolean))].sort();

	return (
		<>
			<PageHeader
				title={t("Material prices", "أسعار المواد")}
				description={t(
					"Your current price per unit for each material. Quotes are priced from this list, so update a price when a supplier changes it.",
					"سعر الوحدة الحالي لكل مادة. تُسعَّر العروض من هذه القائمة، فحدّث السعر متى غيّره المورد.",
				)}
			/>
			<RecordTable
				table="mgmt_materials"
				refs={{ supplier_id: options(suppliers, (s) => s.name) }}
				search
				filter={categories.length > 1 ? { key: "category", label: t("Category", "الفئة"), options: categories.map((c) => ({ value: c, label: c })) } : undefined}
				empty={t("No materials yet. Add the ones you price most often.", "لا توجد مواد بعد. أضف المواد التي تسعّرها أكثر من غيرها.")}
				columns={[
					{ key: "name", label: t("Material", "المادة") },
					{ key: "category", label: t("Category", "الفئة") },
					{ key: "unit", label: t("Unit", "الوحدة") },
					{ key: "unit_price", label: t("Price per unit", "سعر الوحدة"), type: "money" },
					{ key: "supplier", label: t("Supplier", "المورد") },
					{ key: "priced_on", label: t("Checked", "تاريخ التحقق"), type: "date" },
				]}
				rows={materials.map((m) => ({ ...m, supplier: supplierName.get(m.supplier_id ?? 0) ?? "" }))}
			/>
		</>
	);
}
