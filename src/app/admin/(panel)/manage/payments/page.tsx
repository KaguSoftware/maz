import type { Metadata } from "next";
import { RecordTable } from "@/src/components/admin/manage/RecordTable";
import { Section, Stats } from "@/src/components/admin/manage/Stats";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { type JobMoney, allJobMoney, formatDate, formatMoney, isContracted, monthTotal } from "@/src/lib/admin/manage/finance";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { JOB_STATUS, PAY_METHOD, today as todayIn } from "@/src/lib/admin/manage/model";
import { jobLabel, jobOptions, loadLedger, nameMap, newestFirst } from "@/src/lib/admin/manage/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Client payments", "دفعات العملاء") };
}

/** "3 jobs" in Arabic: the counted noun changes with the number. */
const jobsAr = (n: number) => (n === 0 ? "لا مشاريع" : n === 1 ? "مشروع واحد" : n === 2 ? "مشروعان" : n <= 10 ? `${n} مشاريع` : `${n} مشروعًا`);

export default async function PaymentsPage() {
	const ledger = await withAdmin((db) => loadLedger(db));
	const lang = await getLang();
	const t = await getT();
	const { jobs, clients, receipts } = ledger;
	const today = todayIn();
	const money = allJobMoney(jobs, ledger, today);
	const clientName = nameMap(clients, (c) => c.name);
	const jobName = nameMap(jobs, jobLabel);
	const contracted = jobs.filter((j) => isContracted(j.status));
	const owing = contracted.filter((j) => money.get(j.id)!.remaining > 0);
	const sum = (pick: (m: JobMoney) => number) => contracted.reduce((s, j) => s + pick(money.get(j.id)!), 0);
	const year = today.slice(0, 4);

	return (
		<>
			<PageHeader title={t("Client payments", "دفعات العملاء")} description={t("What clients have paid you and what they still owe.", "ما دفعه لك العملاء وما بقي عليهم.")} />
			<Stats
				className="mb-6"
				items={[
					{ label: t("Still to collect", "المتبقي للتحصيل"), value: formatMoney(sum((m) => Math.max(0, m.remaining)), lang), hint: t(`${owing.length} job${owing.length === 1 ? "" : "s"}`, jobsAr(owing.length)) },
					{ label: t("Due now", "مستحق الآن"), value: formatMoney(sum((m) => m.dueNow), lang), tone: sum((m) => m.dueNow) > 0 ? "bad" : "good", hint: t("Scheduled payments past their date", "دفعات مجدولة تجاوزت موعدها") },
					{ label: t("Received this month", "المُستلم هذا الشهر"), value: formatMoney(monthTotal(receipts, (r) => r.received_on, (r) => r.amount, today.slice(0, 7)), lang) },
					{ label: t(`Received in ${year}`, `المُستلم في ${year}`), value: formatMoney(monthTotal(receipts, (r) => r.received_on, (r) => r.amount, year), lang) },
				]}
			/>
			<div className="grid gap-6">
				<Section title={t("Remaining payments", "الدفعات المتبقية")} description={t("Signed jobs with money still to come, most urgent first.", "المشاريع الموقّعة التي ما زالت لها مبالغ مستحقة، الأعجل أولًا.")}>
					<RecordTable
						table="mgmt_jobs"
						readOnly
						search={false}
						empty={t("Nobody owes you anything.", "لا أحد مدين لك بشيء.")}
						columns={[
							{ key: "title", label: t("Job", "المشروع"), href: "/admin/manage/jobs/{id}" },
							{ key: "client", label: t("Client", "العميل") },
							{ key: "status", label: t("Stage", "المرحلة"), type: "badge", labels: JOB_STATUS },
							{ key: "total", label: t("Contract", "قيمة العقد"), type: "money", total: true },
							{ key: "received", label: t("Received", "المُستلم"), type: "money", total: true },
							{ key: "remaining", label: t("To collect", "المتبقي"), type: "money", total: true, signed: true },
							{ key: "dueNow", label: t("Due now", "مستحق الآن"), type: "money", total: true, signed: true },
							{ key: "next", label: t("Next scheduled", "الدفعة المجدولة التالية") },
						]}
						rows={owing
							.map((j) => {
								const m = money.get(j.id)!;
								return {
									id: j.id,
									title: jobLabel(j),
									client: clientName.get(j.client_id ?? 0) ?? "",
									status: j.status,
									total: m.total,
									received: m.received,
									remaining: m.remaining,
									dueNow: m.dueNow || null,
									next: m.next ? `${m.next.label}: ${formatMoney(m.next.outstanding, lang)}${m.next.due_on ? `${t(", ", "، ")}${formatDate(m.next.due_on, lang)}` : ""}` : "",
								};
							})
							.sort((a, b) => (b.dueNow ?? 0) - (a.dueNow ?? 0) || b.remaining - a.remaining)}
					/>
				</Section>
				<Section title={t("Payments received", "الدفعات المُستلمة")}>
					<RecordTable
						table="mgmt_receipts"
						refs={{ job_id: jobOptions(jobs, clients, lang) }}
						addLabel={t("Record a payment", "تسجيل دفعة")}
						empty={t("No payments recorded yet.", "لم تُسجَّل أي دفعات بعد.")}
						columns={[
							{ key: "received_on", label: t("Date", "التاريخ"), type: "date" },
							{ key: "job", label: t("Job", "المشروع"), href: "/admin/manage/jobs/{job_id}" },
							{ key: "client", label: t("Client", "العميل") },
							{ key: "method", label: t("Method", "طريقة الدفع"), labels: PAY_METHOD },
							{ key: "reference", label: t("Ref", "المرجع") },
							{ key: "amount", label: t("Amount", "المبلغ"), type: "money", total: true },
						]}
						rows={newestFirst(receipts, (r) => r.received_on).map((r) => {
							const job = jobs.find((j) => j.id === r.job_id);
							return { ...r, job: jobName.get(r.job_id) ?? "", client: clientName.get(job?.client_id ?? 0) ?? "" };
						})}
					/>
				</Section>
			</div>
		</>
	);
}
