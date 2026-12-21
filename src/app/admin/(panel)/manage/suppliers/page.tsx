import type { Metadata } from "next";
import { RecordTable } from "@/src/components/admin/manage/RecordTable";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { supplierBalances } from "@/src/lib/admin/manage/finance";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { SUPPLIER_KIND, labelsIn, today } from "@/src/lib/admin/manage/model";
import { loadManage } from "@/src/lib/admin/manage/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Suppliers & vendors", "الموردون والبائعون") };
}

export default async function SuppliersPage() {
	const { mgmt_suppliers: suppliers, mgmt_expenses: expenses } = await withAdmin((db) => loadManage(db, ["mgmt_suppliers", "mgmt_expenses"]));
	const balances = supplierBalances(expenses, today());
	const lang = await getLang();
	const t = await getT();

	return (
		<>
			<PageHeader
				title={t("Suppliers & vendors", "الموردون والبائعون")}
				description={t(
					"Material suppliers, subcontractors and equipment hire, with what you have bought and still owe. Record bills and payments under Expenses.",
					"موردو المواد ومقاولو الباطن ومؤجرو المعدات، مع ما اشتريته منهم وما بقي عليك. سجّل الفواتير والدفعات في صفحة المصروفات.",
				)}
			/>
			<RecordTable
				table="mgmt_suppliers"
				search
				filter={{ key: "kind", label: t("Type", "النوع"), options: Object.entries(labelsIn(SUPPLIER_KIND, lang)).map(([value, label]) => ({ value, label })) }}
				empty={t("No suppliers yet.", "لا يوجد موردون بعد.")}
				columns={[
					{ key: "name", label: t("Name", "الاسم") },
					{ key: "kind", label: t("Type", "النوع"), labels: SUPPLIER_KIND },
					{ key: "supplies", label: t("Supplies / does", "ما يورّده أو ينفّذه") },
					{ key: "contact", label: t("Contact", "التواصل") },
					{ key: "billed", label: t("Bought", "المشتريات"), type: "money", total: true },
					{ key: "owed", label: t("You owe", "المتبقي عليك"), type: "money", total: true, signed: true },
					{ key: "overdue", label: t("Past due", "متأخر السداد"), type: "money", total: true, signed: true },
				]}
				rows={suppliers.map((s) => {
					const b = balances.get(s.id);
					return {
						...s,
						contact: [s.contact_person, s.phone].filter(Boolean).join(" · "),
						billed: b?.billed ?? 0,
						owed: b?.owed ?? 0,
						overdue: b?.overdue ?? 0,
					};
				})}
			/>
		</>
	);
}
