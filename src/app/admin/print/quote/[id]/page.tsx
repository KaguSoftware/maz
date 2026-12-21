import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/src/components/admin/manage/PrintButton";
import { withAdmin } from "@/src/lib/admin/auth";
import { dirOf } from "@/src/lib/admin/i18n";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { type ClientRow, type JobRow, type QuoteRow, formatDate, formatMoney, num } from "@/src/lib/admin/manage/finance";
import { lineTotal } from "@/src/lib/admin/manage/schemas";
import { loadConfig } from "@/src/lib/admin/queries";
import type { SiteInfo } from "@/src/lib/content/types";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Quote", "عرض سعر") };
}

const amount = (n: number) => num(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** A quote laid out for printing or saving as PDF, on his letterhead. Outside the panel layout: no sidebar. */
export default async function PrintQuote({ params }: { params: Promise<{ id: string }> }) {
	const { id: raw } = await params;
	const id = Number(raw);
	if (!Number.isInteger(id) || id <= 0) notFound();

	// One round trip: the quote with its job and client embedded, alongside the letterhead settings.
	const { quote, config } = await withAdmin(async (db) => {
		const [{ data: quote }, config] = await Promise.all([
			db
				.from("mgmt_quotes")
				.select("*, job:mgmt_jobs(*, client:mgmt_clients(*))")
				.eq("id", id)
				.maybeSingle<QuoteRow & { job: (JobRow & { client: ClientRow | null }) | null }>(),
			loadConfig(db),
		]);
		return { quote, config };
	});
	if (!quote) notFound();
	const lang = await getLang();
	const t = await getT();
	const job = quote.job;
	const client = job?.client ?? null;

	const site = (config.get("site") ?? {}) as Partial<SiteInfo>;
	const items = quote.items ?? [];

	return (
		<div lang={lang} dir={dirOf(lang)} className="mx-auto max-w-3xl bg-white p-6 text-stone-900 sm:p-10 print:max-w-none print:p-0">
			<style>{"@page { size: A4; margin: 16mm; } @media print { body { background: white; } }"}</style>
			<div className="mb-8 flex flex-wrap items-center justify-between gap-3 print:hidden">
				<Link href={`/admin/manage/jobs/${quote.job_id}#quotes`} className="text-sm text-stone-600 hover:underline">
					{t("← Back to the job", "→ رجوع إلى المشروع")}
				</Link>
				<PrintButton />
			</div>

			<header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-stone-900 pb-6">
				<div>
					<p className="text-2xl font-black ltr:tracking-tight">{site.brand || site.name}</p>
					<p className="text-sm">{site.name}</p>
					{site.licence ? <p className="text-xs text-stone-600">{t("Lic.", "ترخيص رقم")} <span dir="ltr">{site.licence}</span></p> : null}
				</div>
				<div className="text-end text-sm">
					{site.phoneDisplay ? (
						<p>
							<span dir="ltr">{site.phoneDisplay}</span>
						</p>
					) : null}
					{site.email ? (
						<p>
							<span dir="ltr">{site.email}</span>
						</p>
					) : null}
				</div>
			</header>

			<section className="mt-8 flex flex-wrap justify-between gap-6 text-sm">
				<div>
					<p className="text-xs font-semibold text-stone-500 ltr:tracking-wider ltr:uppercase">{t("Quotation for", "عرض سعر مقدَّم إلى")}</p>
					<p className="mt-1 font-semibold">{client?.name ?? "—"}</p>
					{client?.company ? <p>{client.company}</p> : null}
					{client?.phone ? (
						<p>
							<span dir="ltr">{client.phone}</span>
						</p>
					) : null}
				</div>
				<dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-end">
					<dt className="text-stone-500">{t("Quote", "رقم العرض")}</dt>
					<dd className="font-semibold">{quote.ref || `#${quote.id}`}</dd>
					<dt className="text-stone-500">{t("Date", "التاريخ")}</dt>
					<dd>{formatDate(quote.sent_on ?? quote.created_at.slice(0, 10), lang)}</dd>
					{quote.valid_until ? (
						<>
							<dt className="text-stone-500">{t("Valid until", "صالح حتى")}</dt>
							<dd>{formatDate(quote.valid_until, lang)}</dd>
						</>
					) : null}
				</dl>
			</section>

			<section className="mt-6">
				<p className="text-lg font-bold">{job?.title}</p>
				{job?.location ? <p className="text-sm text-stone-600">{job.location}</p> : null}
			</section>

			<table className="mt-6 w-full border-collapse text-sm">
				<thead>
					<tr className="border-b-2 border-stone-900 text-start text-xs ltr:tracking-wider ltr:uppercase">
						<th className="py-2 pe-2 font-semibold">#</th>
						<th className="py-2 pe-2 font-semibold">{t("Description", "الوصف")}</th>
						<th className="py-2 pe-2 font-semibold">{t("Unit", "الوحدة")}</th>
						<th className="py-2 pe-2 text-end font-semibold">{t("Qty", "الكمية")}</th>
						<th className="py-2 pe-2 text-end font-semibold">{t("Rate", "سعر الوحدة")}</th>
						<th className="py-2 text-end font-semibold">{t("Amount", "المبلغ")}</th>
					</tr>
				</thead>
				<tbody>
					{items.length ? (
						items.map((item, i) => (
							<tr key={i} className="border-b border-stone-200 align-top">
								<td className="py-2 pe-2 text-stone-500">{i + 1}</td>
								<td className="py-2 pe-2">{item.description}</td>
								<td className="py-2 pe-2">{item.unit}</td>
								<td className="py-2 pe-2 text-end tabular-nums">{num(item.qty).toLocaleString("en-US")}</td>
								<td className="py-2 pe-2 text-end tabular-nums">{amount(num(item.rate))}</td>
								<td className="py-2 text-end tabular-nums">{amount(lineTotal(item))}</td>
							</tr>
						))
					) : (
						<tr className="border-b border-stone-200">
							<td className="py-2 pe-2 text-stone-500">1</td>
							<td className="py-2 pe-2" colSpan={4}>
								{job?.title} {t("(lump sum)", "(مبلغ مقطوع)")}
							</td>
							<td className="py-2 text-end tabular-nums">{amount(quote.amount)}</td>
						</tr>
					)}
				</tbody>
				<tfoot>
					<tr>
						<td colSpan={5} className="pt-4 pe-2 text-end text-base font-bold">
							{t("Total", "الإجمالي")}
						</td>
						<td className="pt-4 text-end text-base font-bold whitespace-nowrap tabular-nums">{formatMoney(quote.amount, lang)}</td>
					</tr>
				</tfoot>
			</table>

			{quote.notes ? (
				<section className="mt-10 text-sm">
					<p className="text-xs font-semibold text-stone-500 ltr:tracking-wider ltr:uppercase">{t("Terms and notes", "الشروط والملاحظات")}</p>
					<p className="mt-2 whitespace-pre-line">{quote.notes}</p>
				</section>
			) : null}

			<footer className="mt-16 grid grid-cols-2 gap-10 text-sm">
				<div className="border-t border-stone-400 pt-2 text-stone-600">{site.name}</div>
				<div className="border-t border-stone-400 pt-2 text-stone-600">{t("Client acceptance", "موافقة العميل")}</div>
			</footer>
		</div>
	);
}
