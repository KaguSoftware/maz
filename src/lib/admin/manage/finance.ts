import type { Lang } from "../i18n";
import { CONTRACTED_STATUSES, CURRENCY_LABEL, type JobStatus, type QuoteItem, type QuoteStatus } from "./model";

/** Rows as read from the mgmt_* tables. Numeric columns may arrive as strings; everything here goes through num(). */
export interface ClientRow { id: number; name: string; company: string; phone: string; email: string; notes: string }
export interface SupplierRow { id: number; name: string; kind: string; supplies: string; contact_person: string; phone: string; email: string; notes: string }
export interface WorkerRow { id: number; name: string; role: string; phone: string; pay_basis: string; rate: number; active: boolean; notes: string }
export interface JobRow {
	id: number;
	code: string;
	title: string;
	client_id: number | null;
	location: string;
	status: JobStatus;
	contract_value: number | null;
	start_date: string | null;
	end_date: string | null;
	notes: string;
	created_at: string;
}
export interface QuoteRow { id: number; job_id: number; ref: string; status: QuoteStatus; sent_on: string | null; valid_until: string | null; items: QuoteItem[]; amount: number; notes: string; created_at: string }
export interface EventRow { id: number; job_id: number; happened_on: string; kind: string; summary: string }
export interface VariationRow { id: number; job_id: number; raised_on: string; description: string; amount: number; status: "pending" | "approved" | "rejected" }
export interface MilestoneRow { id: number; job_id: number; label: string; amount: number; due_on: string | null }
export interface ReceiptRow { id: number; job_id: number; received_on: string; amount: number; method: string; reference: string; notes: string }
export interface MaterialRow { id: number; name: string; category: string; unit: string; unit_price: number; supplier_id: number | null; priced_on: string | null; notes: string }
export interface ExpenseRow {
	id: number;
	job_id: number | null;
	supplier_id: number | null;
	spent_on: string;
	category: string;
	description: string;
	amount: number;
	paid: number;
	due_on: string | null;
	notes: string;
}
export interface WorkLogRow { id: number; worker_id: number; job_id: number | null; worked_on: string; days: number; amount: number; notes: string }
export interface WorkerPaymentRow { id: number; worker_id: number; paid_on: string; amount: number; method: string; notes: string }

export const num = (v: unknown): number => {
	const n = typeof v === "number" ? v : Number(v);
	return Number.isFinite(n) ? n : 0;
};
const round = (n: number) => Math.round(n * 100) / 100;
const sum = <T>(rows: readonly T[], pick: (row: T) => unknown) => round(rows.reduce((s, r) => s + num(pick(r)), 0));

function groupBy<T, K>(rows: readonly T[], key: (row: T) => K): Map<K, T[]> {
	const map = new Map<K, T[]>();
	for (const row of rows) {
		const k = key(row);
		const list = map.get(k);
		if (list) list.push(row);
		else map.set(k, [row]);
	}
	return map;
}

export interface JobMoney {
	/** Agreed price: the job's contract value, else its accepted quote, else 0. */
	contract: number;
	/** Approved variations (may be negative). */
	variations: number;
	pendingVariations: number;
	/** What the client owes in total: contract + approved variations. */
	total: number;
	received: number;
	/** Still to collect: total − received (negative when overpaid). */
	remaining: number;
	/** Scheduled payments whose date has passed, minus what has been received. */
	dueNow: number;
	/** The first scheduled payment not yet fully covered by what has been received. */
	next: { label: string; amount: number; due_on: string | null; outstanding: number } | null;
	/** Latest quote that is sent or being negotiated. */
	openQuote: number | null;
	expenses: number;
	labour: number;
	costs: number;
	/** Still owed to suppliers for this job. */
	unpaidExpenses: number;
	/** Expected profit: total − costs. */
	profit: number;
	/** Cash so far: received − costs. */
	cash: number;
}

export interface JobData {
	quotes: readonly QuoteRow[];
	variations: readonly VariationRow[];
	milestones: readonly MilestoneRow[];
	receipts: readonly ReceiptRow[];
	expenses: readonly ExpenseRow[];
	workLogs: readonly WorkLogRow[];
}

export function jobMoney(job: Pick<JobRow, "contract_value">, data: JobData, today: string): JobMoney {
	const byNewest = [...data.quotes].sort((a, b) => (b.sent_on ?? b.created_at).localeCompare(a.sent_on ?? a.created_at));
	const accepted = byNewest.find((q) => q.status === "accepted");
	const open = byNewest.find((q) => q.status === "sent" || q.status === "negotiating");

	const contract = job.contract_value !== null && job.contract_value !== undefined ? num(job.contract_value) : accepted ? num(accepted.amount) : 0;
	const variations = sum(data.variations.filter((v) => v.status === "approved"), (v) => v.amount);
	const pendingVariations = sum(data.variations.filter((v) => v.status === "pending"), (v) => v.amount);
	const total = round(contract + variations);
	const received = sum(data.receipts, (r) => r.amount);

	const schedule = [...data.milestones].sort((a, b) => (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999"));
	const dueByToday = sum(schedule.filter((m) => m.due_on && m.due_on <= today), (m) => m.amount);
	let covered = received;
	let next: JobMoney["next"] = null;
	for (const m of schedule) {
		const amount = num(m.amount);
		if (covered >= amount) {
			covered = round(covered - amount);
			continue;
		}
		next = { label: m.label, amount, due_on: m.due_on, outstanding: round(amount - covered) };
		break;
	}

	const expenses = sum(data.expenses, (e) => e.amount);
	const labour = sum(data.workLogs, (w) => w.amount);
	const costs = round(expenses + labour);

	return {
		contract,
		variations,
		pendingVariations,
		total,
		received,
		remaining: round(total - received),
		dueNow: Math.max(0, round(dueByToday - received)),
		next,
		openQuote: open ? num(open.amount) : null,
		expenses,
		labour,
		costs,
		unpaidExpenses: sum(data.expenses, (e) => num(e.amount) - num(e.paid)),
		profit: round(total - costs),
		cash: round(received - costs),
	};
}

/** jobMoney for every job, from the full tables. */
export function allJobMoney(jobs: readonly JobRow[], data: JobData, today: string): Map<number, JobMoney> {
	const by = {
		quotes: groupBy(data.quotes, (r) => r.job_id),
		variations: groupBy(data.variations, (r) => r.job_id),
		milestones: groupBy(data.milestones, (r) => r.job_id),
		receipts: groupBy(data.receipts, (r) => r.job_id),
		expenses: groupBy(data.expenses, (r) => r.job_id),
		workLogs: groupBy(data.workLogs, (r) => r.job_id),
	};
	return new Map(
		jobs.map((job) => [
			job.id,
			jobMoney(
				job,
				{
					quotes: by.quotes.get(job.id) ?? [],
					variations: by.variations.get(job.id) ?? [],
					milestones: by.milestones.get(job.id) ?? [],
					receipts: by.receipts.get(job.id) ?? [],
					expenses: by.expenses.get(job.id) ?? [],
					workLogs: by.workLogs.get(job.id) ?? [],
				},
				today,
			),
		]),
	);
}

/** Money is owed on a job once it is signed. */
export const isContracted = (status: JobStatus) => CONTRACTED_STATUSES.includes(status);

export interface WorkerBalance { days: number; earned: number; paid: number; owed: number; lastWorked: string | null }

export function workerBalances(logs: readonly WorkLogRow[], payments: readonly WorkerPaymentRow[]): Map<number, WorkerBalance> {
	const map = new Map<number, WorkerBalance>();
	const get = (id: number) => {
		let b = map.get(id);
		if (!b) map.set(id, (b = { days: 0, earned: 0, paid: 0, owed: 0, lastWorked: null }));
		return b;
	};
	for (const l of logs) {
		const b = get(l.worker_id);
		b.days = round(b.days + num(l.days));
		b.earned = round(b.earned + num(l.amount));
		if (!b.lastWorked || l.worked_on > b.lastWorked) b.lastWorked = l.worked_on;
	}
	for (const p of payments) {
		const b = get(p.worker_id);
		b.paid = round(b.paid + num(p.amount));
	}
	for (const b of map.values()) b.owed = round(b.earned - b.paid);
	return map;
}

export interface SupplierBalance { billed: number; paid: number; owed: number; overdue: number }

export function supplierBalances(expenses: readonly ExpenseRow[], today: string): Map<number, SupplierBalance> {
	const map = new Map<number, SupplierBalance>();
	for (const e of expenses) {
		if (e.supplier_id === null) continue;
		const b = map.get(e.supplier_id) ?? { billed: 0, paid: 0, owed: 0, overdue: 0 };
		const owed = num(e.amount) - num(e.paid);
		b.billed = round(b.billed + num(e.amount));
		b.paid = round(b.paid + num(e.paid));
		b.owed = round(b.owed + owed);
		if (owed > 0 && e.due_on && e.due_on < today) b.overdue = round(b.overdue + owed);
		map.set(e.supplier_id, b);
	}
	return map;
}

/** Sum of a column over rows dated in the given month (YYYY-MM). */
export function monthTotal<T>(rows: readonly T[], date: (row: T) => string, amount: (row: T) => unknown, month: string): number {
	return sum(rows.filter((r) => date(r).startsWith(month)), amount);
}

/** Amount with the currency: "SAR 1,250.00" / "1,250.00 ر.س". Latin digits in both languages. */
export function formatMoney(value: unknown, lang: Lang = "en"): string {
	const n = num(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
	return lang === "ar" ? `${n}\u00a0${CURRENCY_LABEL.ar}` : `${CURRENCY_LABEL.en} ${n}`;
}

/** "21 Dec 2026" / "21 ديسمبر 2026" (Gregorian, Latin digits). */
export function formatDate(value: string | null | undefined, lang: Lang = "en"): string {
	if (!value) return "";
	const [y, m, d] = value.slice(0, 10).split("-").map(Number);
	if (!y || !m || !d) return value;
	return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(lang === "ar" ? "ar-u-nu-latn-ca-gregory" : "en-GB", {
		day: "numeric",
		month: lang === "ar" ? "long" : "short",
		year: "numeric",
		timeZone: "UTC",
	});
}
