import type { Metadata } from "next";
import { RecordTable } from "@/src/components/admin/manage/RecordTable";
import { Section, Stats } from "@/src/components/admin/manage/Stats";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { formatMoney, monthTotal, workerBalances } from "@/src/lib/admin/manage/finance";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { PAY_BASIS, PAY_METHOD, labelOf, today as todayIn } from "@/src/lib/admin/manage/model";
import { jobLabel, jobOptions, loadManage, nameMap, newestFirst, options } from "@/src/lib/admin/manage/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Workers & wages", "العمال والأجور") };
}

export default async function WorkersPage() {
	const { mgmt_workers: workers, mgmt_work_logs: logs, mgmt_worker_payments: payments, mgmt_jobs: jobs, mgmt_clients: clients } = await withAdmin((db) =>
		loadManage(db, ["mgmt_workers", "mgmt_work_logs", "mgmt_worker_payments", "mgmt_jobs", "mgmt_clients"]),
	);
	const lang = await getLang();
	const t = await getT();
	const today = todayIn();
	const month = today.slice(0, 7);
	const balances = workerBalances(logs, payments);
	const workerName = nameMap(workers, (w) => w.name);
	const jobName = nameMap(jobs, jobLabel);
	const owed = [...balances.values()].reduce((s, b) => s + Math.max(0, b.owed), 0);
	const advances = [...balances.values()].reduce((s, b) => s + Math.max(0, -b.owed), 0);
	const workerOptions = options(
		[...workers].sort((a, b) => Number(b.active) - Number(a.active)),
		(w) => `${w.name}${w.role ? ` (${w.role})` : ""}${w.active ? "" : t(" · inactive", " · لا يعمل حاليًا")}`,
	);
	const recent = (rows: typeof logs) => newestFirst(rows, (l) => l.worked_on).slice(0, 100);

	return (
		<>
			<PageHeader
				title={t("Workers & wages", "العمال والأجور")}
				description={t(
					"Your crew, the days they work, and what you have paid them. Days are priced from each worker's rate unless you enter an amount.",
					"فريقك وأيام عملهم وما دفعته لهم. يُحسب أجر الأيام من أجر كل عامل ما لم تُدخل مبلغًا.",
				)}
			/>
			<Stats
				className="mb-6"
				items={[
					{ label: t("Wages owed", "الأجور المستحقة"), value: formatMoney(owed, lang), tone: owed > 0 ? "warn" : "good" },
					{ label: t("Advances given", "السلف المدفوعة"), value: formatMoney(advances, lang), hint: t("Paid ahead of days worked", "مدفوعة قبل أيام العمل") },
					{ label: t("Labour this month", "تكلفة العمالة هذا الشهر"), value: formatMoney(monthTotal(logs, (l) => l.worked_on, (l) => l.amount, month), lang) },
					{ label: t("Paid this month", "المدفوع هذا الشهر"), value: formatMoney(monthTotal(payments, (p) => p.paid_on, (p) => p.amount, month), lang) },
				]}
			/>
			<div className="grid gap-6">
				<Section title={t("Workers", "العمال")}>
					<RecordTable
						table="mgmt_workers"
						empty={t("No workers yet.", "لا يوجد عمال بعد.")}
						filter={{
							key: "state",
							label: t("Show", "عرض"),
							options: [
								{ value: "active", label: t("Working with me", "يعملون معي") },
								{ value: "inactive", label: t("Not working now", "لا يعملون حاليًا") },
							],
						}}
						columns={[
							{ key: "name", label: t("Name", "الاسم"), href: "/admin/manage/workers/{id}" },
							{ key: "role", label: t("Role", "المهنة") },
							{ key: "pay", label: t("Rate", "الأجر") },
							{ key: "days", label: t("Days", "الأيام"), type: "number", total: true },
							{ key: "earned", label: t("Earned", "المستحق"), type: "money", total: true },
							{ key: "paid", label: t("Paid", "المدفوع"), type: "money", total: true },
							{ key: "owed", label: t("Owed to them", "المتبقي لهم"), type: "money", total: true, signed: true },
						]}
						rows={[...workers]
							.sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name))
							.map((w) => {
								const b = balances.get(w.id);
								return {
									...w,
									state: w.active ? "active" : "inactive",
									pay: `${formatMoney(w.rate, lang)} ${lang === "en" ? labelOf(PAY_BASIS, w.pay_basis, lang).toLowerCase() : labelOf(PAY_BASIS, w.pay_basis, lang)}`,
									days: b?.days ?? 0,
									earned: b?.earned ?? 0,
									paid: b?.paid ?? 0,
									owed: b?.owed ?? 0,
								};
							})}
					/>
				</Section>
				<div className="grid gap-6 xl:grid-cols-2">
					<Section title={t("Days worked", "أيام العمل")} description={t("Latest 100. Open a worker for their full history.", "آخر 100 سجل. افتح صفحة العامل لترى سجله كاملًا.")}>
						<RecordTable
							table="mgmt_work_logs"
							refs={{ worker_id: workerOptions, job_id: jobOptions(jobs, clients, lang) }}
							addLabel={t("Log days", "تسجيل أيام")}
							empty={t("No days logged yet.", "لم تُسجَّل أي أيام عمل بعد.")}
							columns={[
								{ key: "worked_on", label: t("Date", "التاريخ"), type: "date" },
								{ key: "worker", label: t("Worker", "العامل") },
								{ key: "job", label: t("Job", "المشروع") },
								{ key: "days", label: t("Days", "الأيام"), type: "number" },
								{ key: "amount", label: t("Earned", "المستحق"), type: "money" },
							]}
							rows={recent(logs).map((l) => ({ ...l, worker: workerName.get(l.worker_id) ?? "", job: jobName.get(l.job_id ?? 0) ?? "" }))}
						/>
					</Section>
					<Section title={t("Wages paid", "الأجور المدفوعة")} description={t("Latest 100, including advances.", "آخر 100 دفعة، ومنها السلف.")}>
						<RecordTable
							table="mgmt_worker_payments"
							refs={{ worker_id: workerOptions }}
							addLabel={t("Pay wages", "دفع أجور")}
							empty={t("No wages paid yet.", "لم تُدفع أي أجور بعد.")}
							columns={[
								{ key: "paid_on", label: t("Date", "التاريخ"), type: "date" },
								{ key: "worker", label: t("Worker", "العامل") },
								{ key: "method", label: t("Method", "طريقة الدفع"), labels: PAY_METHOD },
								{ key: "notes", label: t("Notes", "ملاحظات") },
								{ key: "amount", label: t("Amount", "المبلغ"), type: "money" },
							]}
							rows={newestFirst(payments, (p) => p.paid_on)
								.slice(0, 100)
								.map((p) => ({ ...p, worker: workerName.get(p.worker_id) ?? "" }))}
						/>
					</Section>
				</div>
			</div>
		</>
	);
}
