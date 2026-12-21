import type { Metadata } from "next";
import { RecordTable } from "@/src/components/admin/manage/RecordTable";
import { Stats } from "@/src/components/admin/manage/Stats";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { formatMoney, num } from "@/src/lib/admin/manage/finance";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { QUOTE_STATUS, type QuoteStatus, labelsIn, today } from "@/src/lib/admin/manage/model";
import { jobLabel, jobOptions, loadManage, nameMap, newestFirst } from "@/src/lib/admin/manage/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Quotes", "عروض الأسعار") };
}

/** "3 quotes" in Arabic: the counted noun changes with the number. */
const quotesAr = (n: number) => (n === 0 ? "لا عروض" : n === 1 ? "عرض واحد" : n === 2 ? "عرضان" : n <= 10 ? `${n} عروض` : `${n} عرضًا`);

export default async function QuotesPage() {
	const { mgmt_quotes: quotes, mgmt_jobs: jobs, mgmt_clients: clients, mgmt_materials: materials } = await withAdmin((db) =>
		loadManage(db, ["mgmt_quotes", "mgmt_jobs", "mgmt_clients", "mgmt_materials"]),
	);
	const lang = await getLang();
	const t = await getT();
	const jobName = nameMap(jobs, jobLabel);
	const clientOf = new Map(jobs.map((j) => [j.id, clients.find((c) => c.id === j.client_id)?.name ?? ""]));
	const now = today();
	const by = (statuses: QuoteStatus[]) => quotes.filter((q) => statuses.includes(q.status));
	const total = (rows: typeof quotes) => formatMoney(rows.reduce((s, q) => s + num(q.amount), 0), lang);
	const decided = by(["accepted", "rejected"]);
	const winRate = decided.length ? Math.round((by(["accepted"]).length / decided.length) * 100) : null;

	return (
		<>
			<PageHeader
				title={t("Quotes", "عروض الأسعار")}
				description={t(
					"Every price you have sent, across all jobs. Open the job to see the negotiation around a quote.",
					"كل الأسعار التي أرسلتها في جميع المشاريع. افتح المشروع لترى سير التفاوض على أي عرض.",
				)}
			/>
			<Stats
				className="mb-6"
				items={[
					{ label: t("Waiting for an answer", "بانتظار الرد"), value: total(by(["sent"])), hint: t(`${by(["sent"]).length} sent`, quotesAr(by(["sent"]).length)) },
					{ label: t("In negotiation", "قيد التفاوض"), value: total(by(["negotiating"])), hint: t(`${by(["negotiating"]).length} quotes`, quotesAr(by(["negotiating"]).length)), tone: by(["negotiating"]).length ? "warn" : "default" },
					{ label: t("Accepted", "العروض المقبولة"), value: total(by(["accepted"])), hint: t(`${by(["accepted"]).length} quotes`, quotesAr(by(["accepted"]).length)), tone: "good" },
					{ label: t("Win rate", "نسبة الترسية"), value: winRate === null ? "—" : `${winRate}%`, hint: t("Accepted out of accepted + rejected", "المقبولة من مجموع المقبولة والمرفوضة") },
				]}
			/>
			<RecordTable
				table="mgmt_quotes"
				refs={{ job_id: jobOptions(jobs, clients, lang) }}
				materials={materials.map((x) => ({ id: x.id, name: x.name, unit: x.unit, unit_price: x.unit_price }))}
				filter={{ key: "status", label: t("Status", "الحالة"), options: Object.entries(labelsIn(QUOTE_STATUS, lang)).map(([value, label]) => ({ value, label })) }}
				search
				empty={t("No quotes yet. Add a job first, then price it here or on the job's page.", "لا توجد عروض أسعار بعد. أضف مشروعًا أولًا، ثم سعّره هنا أو في صفحة المشروع.")}
				columns={[
					{ key: "ref", label: t("Quote", "رقم العرض") },
					{ key: "job", label: t("Job", "المشروع"), href: "/admin/manage/jobs/{job_id}" },
					{ key: "client", label: t("Client", "العميل") },
					{ key: "status", label: t("Status", "الحالة"), type: "badge", labels: QUOTE_STATUS },
					{ key: "sent_on", label: t("Sent", "تاريخ الإرسال"), type: "date" },
					{ key: "validity", label: t("Valid until", "صالح حتى") },
					{ key: "amount", label: t("Total", "الإجمالي"), type: "money", total: true },
					{ key: "print", label: "", type: "link", text: t("Print", "طباعة"), href: "/admin/print/quote/{id}" },
				]}
				rows={newestFirst(quotes, (q) => q.sent_on ?? q.created_at).map((q) => ({
					...q,
					ref: q.ref || `#${q.id}`,
					job: jobName.get(q.job_id) ?? "",
					client: clientOf.get(q.job_id) ?? "",
					validity: q.valid_until ? `${q.valid_until}${q.valid_until < now && (q.status === "sent" || q.status === "negotiating") ? t(" (expired)", " (انتهت صلاحيته)") : ""}` : "",
				}))}
			/>
		</>
	);
}
