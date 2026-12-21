import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RecordForm, RecordTable } from "@/src/components/admin/manage/RecordTable";
import { Section, Stats } from "@/src/components/admin/manage/Stats";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { formatDate, formatMoney, workerBalances } from "@/src/lib/admin/manage/finance";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { PAY_BASIS, PAY_METHOD, labelOf } from "@/src/lib/admin/manage/model";
import { jobLabel, jobOptions, loadManage, nameMap, newestFirst } from "@/src/lib/admin/manage/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Worker", "العامل") };
}

export default async function WorkerPage({ params }: { params: Promise<{ id: string }> }) {
	const { id: raw } = await params;
	const id = Number(raw);
	if (!Number.isInteger(id) || id <= 0) notFound();

	const r = await withAdmin((db) => loadManage(db, ["mgmt_workers", "mgmt_work_logs", "mgmt_worker_payments", "mgmt_jobs", "mgmt_clients"], { worker: id }));
	const worker = r.mgmt_workers[0] as (typeof r.mgmt_workers)[number] & { updated_at: string } | undefined;
	const { mgmt_work_logs: logs, mgmt_worker_payments: payments, mgmt_jobs: jobs, mgmt_clients: clients } = r;
	if (!worker) notFound();

	const lang = await getLang();
	const t = await getT();
	const basis = labelOf(PAY_BASIS, worker.pay_basis, lang);
	const b = workerBalances(logs, payments).get(id) ?? { days: 0, earned: 0, paid: 0, owed: 0, lastWorked: null };
	const jobName = nameMap(jobs, jobLabel);
	const fixed = { worker_id: id };

	return (
		<>
			<PageHeader
				title={worker.name}
				description={`${worker.role || t("Worker", "عامل")} · ${formatMoney(worker.rate, lang)} ${lang === "en" ? basis.toLowerCase() : basis}${worker.active ? "" : t(" · not working with you now", " · لا يعمل معك حاليًا")}`}
				actions={<Link href="/admin/manage/workers" className="text-sm text-stone-600 hover:underline">{t("← All workers", "→ كل العمال")}</Link>}
			/>
			<div className="grid gap-6">
				<Stats
					items={[
						{ label: t("Days worked", "أيام العمل"), value: b.days.toLocaleString("en-US"), hint: b.lastWorked ? t(`Last on ${formatDate(b.lastWorked, lang)}`, `آخر يوم: ${formatDate(b.lastWorked, lang)}`) : undefined },
						{ label: t("Earned", "المستحق"), value: formatMoney(b.earned, lang) },
						{ label: t("Paid", "المدفوع"), value: formatMoney(b.paid, lang) },
						{ label: b.owed < 0 ? t("Advance (they owe you)", "سلفة (مدين لك)") : t("Owed to them", "المتبقي له"), value: formatMoney(Math.abs(b.owed), lang), tone: b.owed > 0 ? "warn" : b.owed < 0 ? "default" : "good" },
					]}
				/>
				<div className="grid gap-6 xl:grid-cols-2">
					<Section title={t("Days worked", "أيام العمل")}>
						<RecordTable
							table="mgmt_work_logs"
							fixed={fixed}
							refs={{ job_id: jobOptions(jobs, clients, lang) }}
							addLabel={t("Log days", "تسجيل أيام")}
							empty={t("No days logged yet.", "لم تُسجَّل أي أيام عمل بعد.")}
							columns={[
								{ key: "worked_on", label: t("Date", "التاريخ"), type: "date" },
								{ key: "job", label: t("Job", "المشروع") },
								{ key: "days", label: t("Days", "الأيام"), type: "number", total: true },
								{ key: "amount", label: t("Earned", "المستحق"), type: "money", total: true },
							]}
							rows={newestFirst(logs, (l) => l.worked_on).map((l) => ({ ...l, job: jobName.get(l.job_id ?? 0) ?? "" }))}
						/>
					</Section>
					<Section title={t("Wages paid", "الأجور المدفوعة")}>
						<RecordTable
							table="mgmt_worker_payments"
							fixed={fixed}
							addLabel={t("Pay wages", "دفع أجور")}
							empty={t("Nothing paid yet.", "لم يُدفع له شيء بعد.")}
							columns={[
								{ key: "paid_on", label: t("Date", "التاريخ"), type: "date" },
								{ key: "method", label: t("Method", "طريقة الدفع"), labels: PAY_METHOD },
								{ key: "notes", label: t("Notes", "ملاحظات") },
								{ key: "amount", label: t("Amount", "المبلغ"), type: "money", total: true },
							]}
							rows={newestFirst(payments, (p) => p.paid_on)}
						/>
					</Section>
				</div>
				<Section title={t("Details", "التفاصيل")}>
					<RecordForm key={worker.updated_at} table="mgmt_workers" inline={false}
						afterDeleteHref="/admin/manage/workers" row={worker} />
				</Section>
			</div>
		</>
	);
}
