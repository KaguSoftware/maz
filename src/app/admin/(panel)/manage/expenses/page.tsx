import type { Metadata } from "next";
import { RecordTable } from "@/src/components/admin/manage/RecordTable";
import { Stats } from "@/src/components/admin/manage/Stats";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { formatMoney, monthTotal, num } from "@/src/lib/admin/manage/finance";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { EXPENSE_CATEGORY, labelsIn, today as todayIn } from "@/src/lib/admin/manage/model";
import { jobLabel, jobOptions, loadManage, nameMap, newestFirst, options } from "@/src/lib/admin/manage/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Expenses & purchases", "المصروفات والمشتريات") };
}

export default async function ExpensesPage() {
	const { mgmt_expenses: expenses, mgmt_jobs: jobs, mgmt_clients: clients, mgmt_suppliers: suppliers } = await withAdmin((db) =>
		loadManage(db, ["mgmt_expenses", "mgmt_jobs", "mgmt_clients", "mgmt_suppliers"]),
	);
	const lang = await getLang();
	const t = await getT();
	const today = todayIn();
	const jobName = nameMap(jobs, jobLabel);
	const supplierName = nameMap(suppliers, (s) => s.name);
	const unpaid = expenses.filter((e) => num(e.amount) > num(e.paid));
	const owed = unpaid.reduce((s, e) => s + num(e.amount) - num(e.paid), 0);
	const overdue = unpaid.filter((e) => e.due_on && e.due_on < today).reduce((s, e) => s + num(e.amount) - num(e.paid), 0);

	return (
		<>
			<PageHeader
				title={t("Expenses & purchases", "المصروفات والمشتريات")}
				description={t(
					"Materials bought, subcontractors, equipment hire, transport and fees. Leave the job empty for general overhead. Labour is logged under Workers.",
					"المواد المشتراة ومقاولو الباطن وتأجير المعدات والنقل والرسوم. اترك المشروع فارغًا للمصاريف العامة. تُسجَّل العمالة في صفحة العمال.",
				)}
			/>
			<Stats
				className="mb-6"
				items={[
					{ label: t("Spent this month", "المنصرف هذا الشهر"), value: formatMoney(monthTotal(expenses, (e) => e.spent_on, (e) => e.amount, today.slice(0, 7)), lang) },
					{ label: t(`Spent in ${today.slice(0, 4)}`, `المنصرف في ${today.slice(0, 4)}`), value: formatMoney(monthTotal(expenses, (e) => e.spent_on, (e) => e.amount, today.slice(0, 4)), lang) },
					{ label: t("Still owed to suppliers", "المتبقي للموردين"), value: formatMoney(owed, lang), hint: t(`${unpaid.length} unpaid bill${unpaid.length === 1 ? "" : "s"}`, `فواتير غير مدفوعة: ${unpaid.length}`), tone: owed > 0 ? "warn" : "good" },
					{ label: t("Past due", "متأخر السداد"), value: formatMoney(overdue, lang), tone: overdue > 0 ? "bad" : "default" },
				]}
			/>
			<RecordTable
				table="mgmt_expenses"
				refs={{ job_id: jobOptions(jobs, clients, lang), supplier_id: options(suppliers, (s) => s.name) }}
				filter={{ key: "category", label: t("Category", "الفئة"), options: Object.entries(labelsIn(EXPENSE_CATEGORY, lang)).map(([value, label]) => ({ value, label })) }}
				search
				addLabel={t("Add expense", "إضافة مصروف")}
				empty={t("No expenses yet.", "لا توجد مصروفات بعد.")}
				columns={[
					{ key: "spent_on", label: t("Date", "التاريخ"), type: "date" },
					{ key: "job", label: t("Job", "المشروع"), href: "/admin/manage/jobs/{job_id}" },
					{ key: "category", label: t("Category", "الفئة"), labels: EXPENSE_CATEGORY },
					{ key: "description", label: t("What for", "البيان") },
					{ key: "supplier", label: t("Supplier", "المورد") },
					{ key: "amount", label: t("Amount", "المبلغ"), type: "money", total: true },
					{ key: "owed", label: t("Unpaid", "غير مدفوع"), type: "money", total: true, signed: true },
					{ key: "due", label: t("Due", "تاريخ الاستحقاق") },
				]}
				rows={newestFirst(expenses, (e) => e.spent_on).map((e) => {
					const owedHere = num(e.amount) - num(e.paid);
					return {
						...e,
						job: e.job_id ? (jobName.get(e.job_id) ?? "") : t("Overhead", "مصاريف عامة"),
						supplier: supplierName.get(e.supplier_id ?? 0) ?? "",
						owed: owedHere,
						due: owedHere > 0 && e.due_on ? `${e.due_on}${e.due_on < today ? t(" (late)", " (متأخر)") : ""}` : "",
					};
				})}
			/>
		</>
	);
}
