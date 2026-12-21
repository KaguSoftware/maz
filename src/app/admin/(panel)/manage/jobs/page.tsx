import type { Metadata } from "next";
import { RecordTable } from "@/src/components/admin/manage/RecordTable";
import { Stats } from "@/src/components/admin/manage/Stats";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { pick } from "@/src/lib/admin/i18n";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { allJobMoney, formatMoney, isContracted } from "@/src/lib/admin/manage/finance";
import { JOB_STATUS, JOB_STATUSES, PIPELINE_STATUSES, today } from "@/src/lib/admin/manage/model";
import { loadLedger, nameMap, options } from "@/src/lib/admin/manage/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Jobs", "المشاريع") };
}

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
	const [{ new: startNew }, ledger] = await Promise.all([searchParams, withAdmin((db) => loadLedger(db))]);
	const { jobs, clients } = ledger;
	const lang = await getLang();
	const t = await getT();
	const money = allJobMoney(jobs, ledger, today());
	const clientName = nameMap(clients, (c) => c.name);
	const count = (statuses: readonly string[]) => jobs.filter((j) => statuses.includes(j.status)).length;
	const pipelineValue = jobs
		.filter((j) => PIPELINE_STATUSES.includes(j.status))
		.reduce((s, j) => s + (money.get(j.id)!.openQuote ?? 0), 0);

	return (
		<>
			<PageHeader
				title={t("Jobs", "المشاريع")}
				description={t(
					"Every job from the first call to the last payment. Open a job to price it, log the negotiation, and track its money.",
					"كل مشروع من أول اتصال حتى آخر دفعة. افتح المشروع لتسعيره وتسجيل التفاوض ومتابعة أمواله.",
				)}
			/>
			<Stats
				className="mb-6"
				items={[
					{ label: t("Leads", "عملاء محتملون"), value: count(["lead"]), hint: t("Not priced yet", "لم تُسعَّر بعد") },
					{ label: t("Price sent / negotiating", "أُرسل السعر / قيد التفاوض"), value: count(["quoted", "negotiating"]), hint: t(`${formatMoney(pipelineValue, lang)} quoted`, `عروض بقيمة ${formatMoney(pipelineValue, lang)}`) },
					{ label: t("Active", "جارية"), value: count(["won", "in_progress"]), hint: t("Signed, not finished", "موقّعة ولم تنتهِ") },
					{ label: t("Completed", "مكتملة"), value: count(["completed"]) },
				]}
			/>
			<RecordTable
				table="mgmt_jobs"
				startAdding={startNew === "1"}
				openAfterCreate="/admin/manage/jobs/{id}"
				refs={{ client_id: options(clients, (c) => (c.company ? `${c.name} (${c.company})` : c.name)) }}
				filter={{ key: "status", label: t("Stage", "المرحلة"), options: JOB_STATUSES.map((s) => ({ value: s, label: pick(lang, JOB_STATUS[s]) })) }}
				search
				empty={t("No jobs yet. Add the first one: a lead is enough.", "لا مشاريع بعد. أضف أول مشروع، ويكفي أن يكون عميلًا محتملًا.")}
				columns={[
					{ key: "code", label: t("Ref", "المرجع") },
					{ key: "title", label: t("Job", "المشروع"), href: "/admin/manage/jobs/{id}" },
					{ key: "client", label: t("Client", "العميل") },
					{ key: "status", label: t("Stage", "المرحلة"), type: "badge", labels: JOB_STATUS },
					{ key: "value", label: t("Contract / quote", "العقد / العرض"), type: "money", total: true },
					{ key: "received", label: t("Received", "المُستلم"), type: "money", total: true },
					{ key: "remaining", label: t("To collect", "المتبقي للتحصيل"), type: "money", total: true, signed: true },
					{ key: "profit", label: t("Profit", "الربح"), type: "money", total: true },
				]}
				rows={[...jobs]
					.sort((a, b) => b.id - a.id)
					.map((j) => {
						const m = money.get(j.id)!;
						const signed = isContracted(j.status);
						return {
							...j,
							client: clientName.get(j.client_id ?? 0) ?? "",
							value: signed || m.total ? m.total : m.openQuote,
							received: m.received || null,
							remaining: signed ? m.remaining : null,
							profit: signed ? m.profit : null,
						};
					})}
			/>
		</>
	);
}
