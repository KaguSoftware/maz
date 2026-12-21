import { z } from "zod";
import {
	EVENT_KIND,
	EXPENSE_CATEGORY,
	JOB_STATUS,
	type ManageTable,
	PAY_BASIS,
	PAY_METHOD,
	QUOTE_STATUS,
	SUPPLIER_KIND,
	VARIATION_STATUS,
} from "./model";

/** Form values arrive as strings; empty means "not set". */
const blank = (v: unknown) => (v === "" || v === undefined ? null : v);

const text = (max: number) => z.string().trim().max(max, `At most ${max} characters.`).default("");
const required = (max: number) => z.string().trim().min(1, "Required.").max(max, `At most ${max} characters.`);
const keys = <T extends Record<string, unknown>>(labels: T) => z.enum(Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]]);

const MAX_AMOUNT = 999_999_999_999;
const toNumber = (v: unknown) => (typeof v === "string" ? Number(v.replace(/[,\s]/g, "")) : v);
const amount = (min: number) =>
	z.preprocess(
		toNumber,
		z
			.number("Enter a number.")
			.min(min, min === 0 ? "Cannot be negative." : `Must be at least ${min}.`)
			.max(MAX_AMOUNT, "Too large.")
			.transform((n) => Math.round(n * 100) / 100),
	);

/** Required amount, at least `min` (use -MAX for amounts that may be negative). */
const money = (min = 0) => z.preprocess((v) => blank(v) ?? NaN, amount(min));
const optionalMoney = z.preprocess(blank, amount(0).nullable());
const positiveMoney = money(0).refine((n) => n > 0, "Must be more than zero.");

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-21.");
const optionalDate = z.preprocess(blank, date.nullable());
const ref = z.preprocess((v) => blank(v) ?? NaN, z.coerce.number().int("Choose one.").positive("Choose one."));
const optionalRef = z.preprocess(blank, z.coerce.number().int().positive().nullable());

export const quoteItemSchema = z.object({
	description: required(300),
	unit: text(20),
	qty: money(0),
	rate: money(0),
});

export const recordId = z.coerce.number().int().positive();

export const MANAGE_SCHEMAS = {
	mgmt_clients: z.object({ name: required(200), company: text(200), phone: text(40), email: text(254), notes: text(5000) }),
	mgmt_suppliers: z.object({
		name: required(200),
		kind: keys(SUPPLIER_KIND),
		supplies: text(200),
		contact_person: text(200),
		phone: text(40),
		email: text(254),
		notes: text(5000),
	}),
	mgmt_workers: z.object({
		name: required(200),
		role: text(100),
		phone: text(40),
		pay_basis: keys(PAY_BASIS),
		rate: money(0),
		active: z.boolean(),
		notes: text(5000),
	}),
	mgmt_jobs: z
		.object({
			title: required(200),
			code: text(40),
			client_id: optionalRef,
			location: text(300),
			status: keys(JOB_STATUS),
			contract_value: optionalMoney,
			start_date: optionalDate,
			end_date: optionalDate,
			notes: text(5000),
		})
		.refine((j) => !j.start_date || !j.end_date || j.end_date >= j.start_date, { message: "The end date is before the start date.", path: ["end_date"] }),
	mgmt_quotes: z
		.object({
			job_id: ref,
			ref: text(60),
			status: keys(QUOTE_STATUS),
			sent_on: optionalDate,
			valid_until: optionalDate,
			items: z.array(quoteItemSchema).max(300, "At most 300 items.").default([]),
			amount: z.preprocess((v) => blank(v) ?? 0, amount(0)),
			notes: text(5000),
		})
		// A quote with items is worth exactly their total.
		.transform((q) => (q.items.length ? { ...q, amount: quoteTotal(q.items) } : q))
		.refine((q) => q.status === "draft" || q.amount > 0, { message: "A quote that has been sent needs a price.", path: ["amount"] }),
	mgmt_job_events: z.object({ job_id: ref, happened_on: date, kind: keys(EVENT_KIND), summary: required(2000) }),
	mgmt_variations: z.object({
		job_id: ref,
		raised_on: date,
		description: required(500),
		amount: money(-MAX_AMOUNT),
		status: keys(VARIATION_STATUS),
	}),
	mgmt_milestones: z.object({ job_id: ref, label: required(200), amount: money(0), due_on: optionalDate }),
	mgmt_receipts: z.object({
		job_id: ref,
		received_on: date,
		amount: positiveMoney,
		method: keys(PAY_METHOD),
		reference: text(100),
		notes: text(2000),
	}),
	mgmt_materials: z.object({
		name: required(200),
		category: text(100),
		unit: required(20),
		unit_price: money(0),
		supplier_id: optionalRef,
		priced_on: optionalDate,
		notes: text(2000),
	}),
	mgmt_expenses: z
		.object({
			spent_on: date,
			job_id: optionalRef,
			category: keys(EXPENSE_CATEGORY),
			supplier_id: optionalRef,
			description: required(500),
			amount: money(0),
			paid: z.preprocess((v) => blank(v) ?? 0, amount(0)),
			due_on: optionalDate,
			notes: text(2000),
		})
		.refine((e) => e.paid <= e.amount, { message: "Paid is more than the amount.", path: ["paid"] }),
	mgmt_work_logs: z.object({
		worker_id: ref,
		job_id: optionalRef,
		worked_on: date,
		days: money(0).refine((n) => n > 0 && n <= 366, "Between 0.5 and 366 days."),
		// Empty: the server prices it from the worker's rate.
		amount: optionalMoney,
		notes: text(500),
	}),
	mgmt_worker_payments: z.object({ worker_id: ref, paid_on: date, amount: positiveMoney, method: keys(PAY_METHOD), notes: text(500) }),
} satisfies Record<ManageTable, z.ZodType>;

export type ManageValues<T extends ManageTable> = z.output<(typeof MANAGE_SCHEMAS)[T]>;

export function lineTotal(item: { qty: number | string; rate: number | string }): number {
	const n = Number(item.qty) * Number(item.rate);
	return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

export function quoteTotal(items: ReadonlyArray<{ qty: number | string; rate: number | string }>): number {
	return Math.round(items.reduce((sum, i) => sum + lineTotal(i), 0) * 100) / 100;
}
