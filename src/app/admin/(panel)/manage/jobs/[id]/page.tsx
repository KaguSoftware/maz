import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, RecordForm, RecordTable } from "@/src/components/admin/manage/RecordTable";
import { Section, Stats } from "@/src/components/admin/manage/Stats";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { type Lang, type T, pick } from "@/src/lib/admin/i18n";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { formatDate, formatMoney, isContracted, jobMoney } from "@/src/lib/admin/manage/finance";
import { EVENT_KIND, EXPENSE_CATEGORY, JOB_STATUS, PAY_METHOD, QUOTE_STATUS, VARIATION_STATUS, today as todayIn } from "@/src/lib/admin/manage/model";
import { jobLabel, loadManage, nameMap, newestFirst, options } from "@/src/lib/admin/manage/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Job", "مشروع") };
}

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
	const { id: raw } = await params;
	const id = Number(raw);
	if (!Number.isInteger(id) || id <= 0) notFound();

	// One call: the job's own records, plus the directories its forms choose from.
	const r = await withAdmin((db) =>
		loadManage(
			db,
			["mgmt_jobs", "mgmt_quotes", "mgmt_job_events", "mgmt_variations", "mgmt_milestones", "mgmt_receipts", "mgmt_expenses", "mgmt_work_logs", "mgmt_clients", "mgmt_suppliers", "mgmt_workers", "mgmt_materials"],
			{ job: id },
		),
	);
	const job = r.mgmt_jobs[0];
	const { mgmt_quotes: quotes, mgmt_job_events: events, mgmt_variations: variations, mgmt_milestones: milestones, mgmt_receipts: receipts, mgmt_expenses: expenses, mgmt_work_logs: workLogs } = r;
	const { mgmt_clients: clients, mgmt_suppliers: suppliers, mgmt_workers: workers, mgmt_materials: materials } = r;
	if (!job) notFound();
	const lang = await getLang();
	const t = await getT();
	const money = (n: number) => formatMoney(n, lang);

	const today = todayIn();
	const m = jobMoney(job, { quotes, variations, milestones, receipts, expenses, workLogs }, today);
	const client = clients.find((c) => c.id === job.client_id);
	const supplierName = nameMap(suppliers, (s) => s.name);
	const workerName = nameMap(workers, (w) => w.name);
	const fixed = { job_id: id };
	const signed = isContracted(job.status);
	const latestQuote = newestFirst(quotes, (q) => q.sent_on ?? q.created_at)[0];

	return (
		<>
			<PageHeader
				title={jobLabel(job)}
				description={
					<span className="flex flex-wrap items-center gap-2">
						<Badge value={job.status} label={pick(lang, JOB_STATUS[job.status])} />
						{client ? (
							<span>
								{client.name}
								{client.phone ? (
									<>
										{" · "}
										<span dir="ltr">{client.phone}</span>
									</>
								) : null}
							</span>
						) : (
							<span>{t("No client set", "لم يُحدَّد عميل")}</span>
						)}
						{job.location ? <span>· {job.location}</span> : null}
						{job.start_date ? (
							<span>
								· {formatDate(job.start_date, lang)}
								{job.end_date ? t(` to ${formatDate(job.end_date, lang)}`, ` إلى ${formatDate(job.end_date, lang)}`) : ""}
							</span>
						) : null}
					</span>
				}
				actions={
					<div className="flex flex-wrap items-center gap-3 text-sm">
						{latestQuote ? (
							<a href={`/admin/print/quote/${latestQuote.id}`} target="_blank" rel="noreferrer" className="rounded-lg border border-stone-300 bg-white px-3 py-2 font-medium hover:bg-stone-50">
								{t("Print latest quote ↗", "طباعة أحدث عرض سعر ↖")}
							</a>
						) : null}
						<Link href="/admin/manage/jobs" className="text-stone-600 hover:underline">
							{t("← All jobs", "→ كل المشاريع")}
						</Link>
					</div>
				}
			/>

			<nav aria-label={t("On this page", "في هذه الصفحة")} className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600">
				{[
					["#details", t("Details", "التفاصيل")],
					["#quotes", t("Quotes", "عروض الأسعار")],
					["#log", t("Negotiation log", "سجل التفاوض")],
					["#variations", t("Variations", "أوامر التغيير")],
					["#payments", t("Payments", "الدفعات")],
					["#costs", t("Costs", "التكاليف")],
				].map(([href, label]) => (
					<a key={href} href={href} className="hover:text-stone-950 hover:underline">
						{label}
					</a>
				))}
			</nav>

			<div className="grid gap-6">
				<Stats
					items={[
						{
							label: signed ? t("Contract total", "إجمالي العقد") : t("Latest open quote", "أحدث عرض سعر مفتوح"),
							value: money(signed ? m.total : (m.openQuote ?? m.total)),
							hint:
								m.variations || m.pendingVariations
									? t(
											`${money(m.contract)} + variations ${money(m.variations)}${m.pendingVariations ? ` (${money(m.pendingVariations)} pending)` : ""}`,
											`${money(m.contract)} + أوامر تغيير ${money(m.variations)}${m.pendingVariations ? ` (${money(m.pendingVariations)} بانتظار الموافقة)` : ""}`,
										)
									: undefined,
						},
						{
							label: t("Received", "المُستلم"),
							value: money(m.received),
							hint: m.total > 0 ? t(`${Math.round((m.received / m.total) * 100)}% of the total`, `${Math.round((m.received / m.total) * 100)}% من الإجمالي`) : undefined,
							tone: m.total > 0 && m.remaining <= 0 ? "good" : "default",
						},
						{
							label: m.remaining < 0 ? t("Overpaid", "مدفوع بالزيادة") : t("Still to collect", "المتبقي للتحصيل"),
							value: money(Math.abs(m.remaining)),
							hint:
								m.dueNow > 0
									? t(`${money(m.dueNow)} due now`, `${money(m.dueNow)} مستحق الآن`)
									: m.next
										? t(
												`Next: ${m.next.label}${m.next.due_on ? `, ${formatDate(m.next.due_on, lang)}` : ""}`,
												`التالي: ${m.next.label}${m.next.due_on ? `، ${formatDate(m.next.due_on, lang)}` : ""}`,
											)
										: undefined,
							tone: m.dueNow > 0 ? "bad" : "default",
						},
						{
							label: t("Profit", "الربح"),
							value: money(m.profit),
							hint: t(
								`Costs ${money(m.costs)} (purchases ${money(m.expenses)}, labour ${money(m.labour)})${m.unpaidExpenses > 0 ? ` · ${money(m.unpaidExpenses)} unpaid` : ""}`,
								`التكاليف ${money(m.costs)} (مشتريات ${money(m.expenses)}، عمالة ${money(m.labour)})${m.unpaidExpenses > 0 ? ` · ${money(m.unpaidExpenses)} غير مدفوع` : ""}`,
							),
							tone: m.profit < 0 ? "bad" : "default",
						},
					]}
				/>

				<Section id="details" title={t("Details", "التفاصيل")}>
					<RecordForm
						key={job.updated_at}
						table="mgmt_jobs"
						inline={false}
						afterDeleteHref="/admin/manage/jobs"
						row={job}
						refs={{ client_id: options(clients, (c) => (c.company ? `${c.name} (${c.company})` : c.name)) }}
					/>
				</Section>

				<Section
					id="quotes"
					title={t("Quotes", "عروض الأسعار")}
					description={t(
						"Each price you send. Price a quote item by item from your material prices. Marking one Accepted sets the contract price and moves the job to Won.",
						"كل سعر ترسله. سعّر العرض بندًا بندًا من أسعار المواد. وإذا جعلت حالة العرض «مقبول» صار سعره قيمة العقد وانتقل المشروع إلى «تمت الترسية».",
					)}
				>
					<RecordTable
						table="mgmt_quotes"
						fixed={fixed}
						materials={materials.map((x) => ({ id: x.id, name: x.name, unit: x.unit, unit_price: x.unit_price }))}
						empty={t("No quotes yet.", "لا عروض أسعار بعد.")}
						columns={[
							{ key: "ref", label: t("Quote", "عرض السعر") },
							{ key: "status", label: t("Status", "الحالة"), type: "badge", labels: QUOTE_STATUS },
							{ key: "sent_on", label: t("Sent", "تاريخ الإرسال"), type: "date" },
							{ key: "valid_until", label: t("Valid until", "صالح حتى"), type: "date" },
							{ key: "lines", label: t("Items", "البنود"), type: "number" },
							{ key: "amount", label: t("Total", "الإجمالي"), type: "money" },
							{ key: "print", label: "", type: "link", text: t("Print", "طباعة"), href: "/admin/print/quote/{id}" },
						]}
						rows={newestFirst(quotes, (q) => q.sent_on ?? q.created_at).map((q) => ({ ...q, ref: q.ref || `#${q.id}`, lines: q.items.length }))}
					/>
				</Section>

				<Section id="log" title={t("Negotiation and site log", "سجل التفاوض والموقع")} description={t("Calls, meetings, offers and site visits, newest first.", "المكالمات والاجتماعات والعروض وزيارات الموقع، الأحدث أولًا.")}>
					<RecordTable
						table="mgmt_job_events"
						fixed={fixed}
						addLabel={t("Add to the log", "إضافة إلى السجل")}
						empty={t("Nothing logged yet.", "لا قيود في السجل بعد.")}
						columns={[
							{ key: "happened_on", label: t("Date", "التاريخ"), type: "date" },
							{ key: "kind", label: t("Type", "النوع"), labels: EVENT_KIND },
							{ key: "summary", label: t("What happened", "ما حدث") },
						]}
						rows={newestFirst(events, (e) => e.happened_on)}
					/>
				</Section>

				<Section
					id="variations"
					title={t("Variations", "أوامر التغيير")}
					description={t("Changes to the agreed work. Approved variations are added to the contract total.", "تعديلات على الأعمال المتفق عليها. تُضاف أوامر التغيير المعتمدة إلى إجمالي العقد.")}
				>
					<RecordTable
						table="mgmt_variations"
						fixed={fixed}
						empty={t("No variations.", "لا أوامر تغيير.")}
						columns={[
							{ key: "raised_on", label: t("Date", "التاريخ"), type: "date" },
							{ key: "description", label: t("Change", "التغيير") },
							{ key: "status", label: t("Status", "الحالة"), type: "badge", labels: VARIATION_STATUS },
							{ key: "amount", label: t("Amount", "المبلغ"), type: "money", total: true },
						]}
						rows={newestFirst(variations, (v) => v.raised_on)}
					/>
				</Section>

				<Section id="payments" title={t("Payments from the client", "دفعات العميل")}>
					<div className="grid gap-6 lg:grid-cols-2">
						<div className="grid content-start gap-2">
							<h3 className="font-semibold">{t("Payment schedule", "جدول الدفعات")}</h3>
							<p className="text-sm text-stone-500">{t("What was agreed: advance, stages, retention.", "ما اتُّفق عليه: الدفعة المقدمة والمراحل والمبلغ المحتجز.")}</p>
							<RecordTable
								table="mgmt_milestones"
								fixed={fixed}
								search={false}
								empty={t("No schedule agreed yet.", "لم يُتفق على جدول دفعات بعد.")}
								columns={[
									{ key: "label", label: t("Payment", "الدفعة") },
									{ key: "due_on", label: t("Due", "تاريخ الاستحقاق"), type: "date" },
									{ key: "amount", label: t("Amount", "المبلغ"), type: "money", total: true },
									{ key: "state", label: "" },
								]}
								rows={scheduleState(milestones, m.received, today, t, lang)}
							/>
						</div>
						<div className="grid content-start gap-2">
							<h3 className="font-semibold">{t("Received", "المُستلم")}</h3>
							<p className="text-sm text-stone-500">{t("Every payment that came in.", "كل دفعة وصلت.")}</p>
							<RecordTable
								table="mgmt_receipts"
								fixed={fixed}
								search={false}
								addLabel={t("Record a payment", "تسجيل دفعة")}
								empty={t("Nothing received yet.", "لم يُستلم شيء بعد.")}
								columns={[
									{ key: "received_on", label: t("Date", "التاريخ"), type: "date" },
									{ key: "method", label: t("Method", "طريقة الدفع"), labels: PAY_METHOD },
									{ key: "reference", label: t("Ref", "المرجع") },
									{ key: "amount", label: t("Amount", "المبلغ"), type: "money", total: true },
								]}
								rows={newestFirst(receipts, (r) => r.received_on)}
							/>
						</div>
					</div>
				</Section>

				<Section id="costs" title={t("Costs", "التكاليف")}>
					<div className="grid gap-6">
						<div className="grid gap-2">
							<h3 className="font-semibold">{t("Purchases and subcontractors", "المشتريات ومقاولو الباطن")}</h3>
							<RecordTable
								table="mgmt_expenses"
								fixed={fixed}
								refs={{ supplier_id: options(suppliers, (s) => s.name) }}
								empty={t("No purchases for this job yet.", "لا مشتريات لهذا المشروع بعد.")}
								columns={[
									{ key: "spent_on", label: t("Date", "التاريخ"), type: "date" },
									{ key: "category", label: t("Category", "الفئة"), labels: EXPENSE_CATEGORY },
									{ key: "description", label: t("What for", "الغرض") },
									{ key: "supplier", label: t("Supplier", "المورد") },
									{ key: "amount", label: t("Amount", "المبلغ"), type: "money", total: true },
									{ key: "owed", label: t("Unpaid", "غير مدفوع"), type: "money", total: true, signed: true },
								]}
								rows={newestFirst(expenses, (e) => e.spent_on).map((e) => ({ ...e, supplier: supplierName.get(e.supplier_id ?? 0) ?? "", owed: Number(e.amount) - Number(e.paid) }))}
							/>
						</div>
						<div className="grid gap-2">
							<h3 className="font-semibold">{t("Labour", "العمالة")}</h3>
							<RecordTable
								table="mgmt_work_logs"
								fixed={fixed}
								refs={{ worker_id: options(workers.filter((w) => w.active || workLogs.some((l) => l.worker_id === w.id)), (w) => `${w.name}${w.role ? ` (${w.role})` : ""}`) }}
								addLabel={t("Log days worked", "تسجيل أيام العمل")}
								empty={t("No days logged on this job yet.", "لم تُسجَّل أيام عمل لهذا المشروع بعد.")}
								columns={[
									{ key: "worked_on", label: t("Date", "التاريخ"), type: "date" },
									{ key: "worker", label: t("Worker", "العامل") },
									{ key: "days", label: t("Days", "الأيام"), type: "number", total: true },
									{ key: "amount", label: t("Earned", "الأجر"), type: "money", total: true },
									{ key: "notes", label: t("Notes", "ملاحظات") },
								]}
								rows={newestFirst(workLogs, (w) => w.worked_on).map((w) => ({ ...w, worker: workerName.get(w.worker_id) ?? "" }))}
							/>
						</div>
					</div>
				</Section>
			</div>
		</>
	);
}

/** Marks each scheduled payment as paid, part paid, overdue or upcoming, filling them in date order from what was received. */
function scheduleState(milestones: Array<{ id: number; label: string; amount: number; due_on: string | null }>, received: number, today: string, t: T, lang: Lang) {
	let left = received;
	return [...milestones]
		.sort((a, b) => (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999"))
		.map((ms) => {
			const amount = Number(ms.amount);
			const covered = Math.min(left, amount);
			left = Math.max(0, left - amount);
			const state =
				covered >= amount
					? t("✓ Paid", "✓ مدفوع")
					: covered > 0
						? t(`Part paid (${formatMoney(amount - covered, lang)} left)`, `مدفوع جزئيًا (متبقٍّ ${formatMoney(amount - covered, lang)})`)
						: ms.due_on && ms.due_on <= today
							? t("Overdue", "متأخر السداد")
							: t("Upcoming", "قادم");
			return { ...ms, state };
		});
}
