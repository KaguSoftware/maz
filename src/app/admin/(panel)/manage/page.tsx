import type { Metadata } from "next";
import Link from "next/link";
import { RecordTable } from "@/src/components/admin/manage/RecordTable";
import { Section, Stats } from "@/src/components/admin/manage/Stats";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { allJobMoney, formatDate, formatMoney, isContracted, monthTotal, num, supplierBalances, workerBalances } from "@/src/lib/admin/manage/finance";
import { JOB_STATUS, OPEN_QUOTE_STATUSES, PIPELINE_STATUSES, today as todayIn } from "@/src/lib/admin/manage/model";
import { jobLabel, loadLedger, nameMap } from "@/src/lib/admin/manage/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Management", "الإدارة") };
}

export default async function ManageDashboard() {
	const ledger = await withAdmin((db) => loadLedger(db, ["mgmt_workers", "mgmt_worker_payments", "mgmt_suppliers"]));
	const lang = await getLang();
	const t = await getT();
	const money = (n: number) => formatMoney(n, lang);
	const { mgmt_workers: workers, mgmt_worker_payments: payments, mgmt_suppliers: suppliers } = ledger;
	const { jobs, clients, quotes, receipts, expenses, workLogs } = ledger;
	const today = todayIn();
	const month = today.slice(0, 7);
	const moneyByJob = allJobMoney(jobs, ledger, today);
	const clientName = nameMap(clients, (c) => c.name);
	const jobName = nameMap(jobs, jobLabel);

	const contracted = jobs.filter((j) => isContracted(j.status));
	const active = jobs.filter((j) => j.status === "won" || j.status === "in_progress");
	const toCollect = contracted.reduce((s, j) => s + Math.max(0, moneyByJob.get(j.id)!.remaining), 0);
	const dueNow = contracted.reduce((s, j) => s + moneyByJob.get(j.id)!.dueNow, 0);
	const openQuotes = quotes.filter((q) => OPEN_QUOTE_STATUSES.includes(q.status));
	const pipelineJobs = jobs.filter((j) => PIPELINE_STATUSES.includes(j.status));
	const owedSuppliers = expenses.reduce((s, e) => s + num(e.amount) - num(e.paid), 0);
	const balances = workerBalances(workLogs, payments);
	const owedWorkers = [...balances.values()].reduce((s, b) => s + Math.max(0, b.owed), 0);
	const receivedMonth = monthTotal(receipts, (r) => r.received_on, (r) => r.amount, month);
	const spentMonth = monthTotal(expenses, (e) => e.spent_on, (e) => e.amount, month) + monthTotal(workLogs, (w) => w.worked_on, (w) => w.amount, month);
	const activeProfit = active.reduce((s, j) => s + moneyByJob.get(j.id)!.profit, 0);

	// Things to act on.
	const attention: Array<{ text: string; href: string; tone: "bad" | "warn" }> = [];
	for (const j of contracted) {
		const m = moneyByJob.get(j.id)!;
		if (m.dueNow > 0) attention.push({ tone: "bad", href: `/admin/manage/jobs/${j.id}#payments`, text: t(`${jobLabel(j)}: ${money(m.dueNow)} due from ${clientName.get(j.client_id ?? 0) ?? "the client"}`, `${jobLabel(j)}: ${money(m.dueNow)} مستحق على ${clientName.get(j.client_id ?? 0) ?? "العميل"}`) });
	}
	for (const [id, b] of supplierBalances(expenses, today)) {
		if (b.overdue > 0) attention.push({ tone: "bad", href: "/admin/manage/expenses", text: t(`${suppliers.find((s) => s.id === id)?.name ?? "Supplier"}: ${money(b.overdue)} past its due date`, `${suppliers.find((s) => s.id === id)?.name ?? "مورد"}: ${money(b.overdue)} متأخر السداد`) });
	}
	const lateNoSupplier = expenses
		.filter((e) => e.supplier_id === null && e.due_on && e.due_on < today)
		.reduce((s, e) => s + Math.max(0, num(e.amount) - num(e.paid)), 0);
	if (lateNoSupplier > 0) attention.push({ tone: "bad", href: "/admin/manage/expenses", text: t(`Bills with no supplier set: ${money(lateNoSupplier)} past their due date`, `فواتير بلا مورد محدد: ${money(lateNoSupplier)} متأخر السداد`) });
	for (const q of openQuotes) {
		if (q.valid_until && q.valid_until < today) attention.push({ tone: "warn", href: `/admin/manage/jobs/${q.job_id}#quotes`, text: t(`Quote ${q.ref || `#${q.id}`} for ${jobName.get(q.job_id)} expired on ${formatDate(q.valid_until, lang)} with no answer`, `انتهت صلاحية العرض ${q.ref || `#${q.id}`} لمشروع ${jobName.get(q.job_id)} في ${formatDate(q.valid_until, lang)} دون رد`) });
	}
	for (const w of workers) {
		const b = balances.get(w.id);
		if (b && b.owed > 0) attention.push({ tone: "warn", href: `/admin/manage/workers/${w.id}`, text: t(`${w.name}: ${money(b.owed)} wages unpaid`, `${w.name}: أجور غير مدفوعة بقيمة ${money(b.owed)}`) });
	}

	return (
		<>
			<PageHeader
				title={t("Management", "الإدارة")}
				description={t("Your jobs and money at a glance. Only you can see this: none of it is on the website.", "مشاريعك وأموالك في لمحة. هذه الصفحة لك وحدك، ولا يظهر شيء منها على الموقع.")}
				actions={
					<div className="flex flex-wrap gap-2">
						<Link href="/admin/manage/jobs?new=1" className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700">
							{t("New job", "مشروع جديد")}
						</Link>
						<Link href="/admin/manage/payments" className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium hover:bg-stone-50">
							{t("Record a payment", "تسجيل دفعة")}
						</Link>
					</div>
				}
			/>
			<div className="grid gap-6">
				<div className="grid gap-2">
					<h2 className="text-sm font-semibold text-stone-500">{t("Owed to you", "مستحق لك")}</h2>
					<Stats
						items={[
							{ label: t("Still to collect", "المتبقي للتحصيل"), value: money(toCollect), hint: t(`On ${contracted.length} signed job${contracted.length === 1 ? "" : "s"}`, `المشاريع الموقّعة: ${contracted.length}`), href: "/admin/manage/payments" },
							{ label: t("Due now", "مستحق الآن"), value: money(dueNow), hint: t("Scheduled payments past their date", "دفعات مجدولة تجاوزت موعدها"), tone: dueNow > 0 ? "bad" : "good", href: "/admin/manage/payments" },
							{ label: t("Received this month", "المُستلم هذا الشهر"), value: money(receivedMonth), href: "/admin/manage/payments" },
							{
								label: t("Open quotes", "عروض الأسعار المفتوحة"),
								value: money(openQuotes.reduce((s, q) => s + num(q.amount), 0)),
								hint: t(`${openQuotes.length} waiting · ${pipelineJobs.length} job${pipelineJobs.length === 1 ? "" : "s"} in the pipeline`, `بانتظار الرد: ${openQuotes.length} · مشاريع قيد الترسية: ${pipelineJobs.length}`),
								href: "/admin/manage/quotes",
							},
						]}
					/>
				</div>
				<div className="grid gap-2">
					<h2 className="text-sm font-semibold text-stone-500">{t("You owe", "مستحق عليك")}</h2>
					<Stats
						items={[
							{ label: t("Owed to suppliers", "مستحق للموردين"), value: money(owedSuppliers), tone: owedSuppliers > 0 ? "warn" : "default", href: "/admin/manage/expenses" },
							{ label: t("Owed to workers", "مستحق للعمال"), value: money(owedWorkers), tone: owedWorkers > 0 ? "warn" : "default", href: "/admin/manage/workers" },
							{ label: t("Spent this month", "المنصرف هذا الشهر"), value: money(spentMonth), hint: t("Purchases and labour", "المشتريات والعمالة"), href: "/admin/manage/expenses" },
							{ label: t("Expected profit, active jobs", "الربح المتوقع للمشاريع الجارية"), value: money(activeProfit), hint: t("Contract minus costs so far", "قيمة العقد بعد خصم التكاليف حتى الآن"), tone: activeProfit < 0 ? "bad" : "default" },
						]}
					/>
				</div>

				{attention.length ? (
					<Section title={t("Needs your attention", "يحتاج إلى متابعتك")}>
						<ul className="grid gap-2 text-sm">
							{attention.map((a) => (
								<li key={a.text}>
									<Link href={a.href} className={a.tone === "bad" ? "font-medium text-red-800 hover:underline" : "text-amber-900 hover:underline"}>
										{a.tone === "bad" ? "● " : "○ "}
										{a.text}
									</Link>
								</li>
							))}
						</ul>
					</Section>
				) : null}

				<Section title={t("Active jobs", "المشاريع الجارية")} description={t("Signed and not finished.", "موقّعة ولم تنتهِ بعد.")}>
					<RecordTable
						table="mgmt_jobs"
						readOnly
						search={false}
						empty={t("No active jobs. Win one from the pipeline on the Jobs page.", "لا مشاريع جارية. تابع المشاريع قيد الترسية في صفحة المشاريع.")}
						columns={[
							{ key: "title", label: t("Job", "المشروع"), href: "/admin/manage/jobs/{id}" },
							{ key: "client", label: t("Client", "العميل") },
							{ key: "status", label: t("Stage", "المرحلة"), type: "badge", labels: JOB_STATUS },
							{ key: "total", label: t("Contract", "قيمة العقد"), type: "money", total: true },
							{ key: "received", label: t("Received", "المُستلم"), type: "money", total: true },
							{ key: "remaining", label: t("To collect", "المتبقي للتحصيل"), type: "money", total: true, signed: true },
							{ key: "costs", label: t("Costs", "التكاليف"), type: "money", total: true },
							{ key: "profit", label: t("Profit", "الربح"), type: "money", total: true },
						]}
						rows={active.map((j) => {
							const m = moneyByJob.get(j.id)!;
							return { id: j.id, title: jobLabel(j), client: clientName.get(j.client_id ?? 0) ?? "", status: j.status, total: m.total, received: m.received, remaining: m.remaining, costs: m.costs, profit: m.profit };
						})}
					/>
				</Section>
			</div>
		</>
	);
}
