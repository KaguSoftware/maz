import { describe, expect, it } from "vitest";
import {
	type ExpenseRow,
	type QuoteRow,
	allJobMoney,
	jobMoney,
	monthTotal,
	supplierBalances,
	workerBalances,
} from "@/src/lib/admin/manage/finance";
import { FIELDS, MANAGE_TABLES, today } from "@/src/lib/admin/manage/model";
import { MANAGE_SCHEMAS, quoteTotal } from "@/src/lib/admin/manage/schemas";

const TODAY = "2026-12-21";
const none = { quotes: [], variations: [], milestones: [], receipts: [], expenses: [], workLogs: [] };
const quote = (q: Partial<QuoteRow>): QuoteRow => ({ id: 1, job_id: 1, ref: "", status: "draft", sent_on: null, valid_until: null, items: [], amount: 0, notes: "", created_at: "2026-01-01T00:00:00Z", ...q });
const expense = (e: Partial<ExpenseRow>): ExpenseRow => ({ id: 1, job_id: 1, supplier_id: null, spent_on: TODAY, category: "materials", description: "x", amount: 0, paid: 0, due_on: null, notes: "", ...e });

describe("jobMoney", () => {
	it("is all zero for an empty job", () => {
		const m = jobMoney({ contract_value: null }, none, TODAY);
		expect(m).toMatchObject({ contract: 0, total: 0, received: 0, remaining: 0, dueNow: 0, next: null, costs: 0, profit: 0 });
	});

	it("uses the contract value, plus approved variations only", () => {
		const m = jobMoney(
			{ contract_value: 100_000 },
			{
				...none,
				variations: [
					{ id: 1, job_id: 1, raised_on: TODAY, description: "extra wall", amount: 5_000, status: "approved" },
					{ id: 2, job_id: 1, raised_on: TODAY, description: "less paving", amount: -2_000, status: "approved" },
					{ id: 3, job_id: 1, raised_on: TODAY, description: "maybe", amount: 9_999, status: "pending" },
					{ id: 4, job_id: 1, raised_on: TODAY, description: "no", amount: 7_000, status: "rejected" },
				],
			},
			TODAY,
		);
		expect(m.contract).toBe(100_000);
		expect(m.variations).toBe(3_000);
		expect(m.pendingVariations).toBe(9_999);
		expect(m.total).toBe(103_000);
	});

	it("falls back to the accepted quote when no contract value is set, and reports the newest open quote", () => {
		const m = jobMoney(
			{ contract_value: null },
			{
				...none,
				quotes: [
					quote({ id: 1, status: "accepted", amount: 80_000, sent_on: "2026-03-01" }),
					quote({ id: 2, status: "sent", amount: 90_000, sent_on: "2026-01-01" }),
					quote({ id: 3, status: "negotiating", amount: 85_000, sent_on: "2026-02-01" }),
				],
			},
			TODAY,
		);
		expect(m.contract).toBe(80_000);
		expect(m.openQuote).toBe(85_000);
	});

	it("an explicit contract value of 0 wins over the accepted quote", () => {
		const m = jobMoney({ contract_value: 0 }, { ...none, quotes: [quote({ status: "accepted", amount: 50 })] }, TODAY);
		expect(m.contract).toBe(0);
	});

	it("works out what is due now and the next scheduled payment from what was received", () => {
		const m = jobMoney(
			{ contract_value: 100_000 },
			{
				...none,
				milestones: [
					{ id: 2, job_id: 1, label: "Stage 1", amount: 40_000, due_on: "2026-12-01" },
					{ id: 1, job_id: 1, label: "Advance", amount: 30_000, due_on: "2026-11-01" },
					{ id: 3, job_id: 1, label: "Completion", amount: 30_000, due_on: "2027-02-01" },
				],
				receipts: [{ id: 1, job_id: 1, received_on: "2026-11-02", amount: 50_000, method: "cash", reference: "", notes: "" }],
			},
			TODAY,
		);
		expect(m.received).toBe(50_000);
		expect(m.remaining).toBe(50_000);
		expect(m.dueNow).toBe(20_000); // 70k due by today − 50k received
		expect(m.next).toEqual({ label: "Stage 1", amount: 40_000, due_on: "2026-12-01", outstanding: 20_000 });
	});

	it("counts purchases and labour as costs, and tracks what is unpaid", () => {
		const m = jobMoney(
			{ contract_value: "10000.50" as unknown as number },
			{
				...none,
				expenses: [expense({ amount: 3000, paid: 1000 }), expense({ id: 2, amount: "500.25" as unknown as number, paid: 500.25 })],
				workLogs: [{ id: 1, worker_id: 1, job_id: 1, worked_on: TODAY, days: 2, amount: 400, notes: "" }],
				receipts: [{ id: 1, job_id: 1, received_on: TODAY, amount: 2000, method: "cash", reference: "", notes: "" }],
			},
			TODAY,
		);
		expect(m.expenses).toBe(3500.25);
		expect(m.labour).toBe(400);
		expect(m.costs).toBe(3900.25);
		expect(m.unpaidExpenses).toBe(2000);
		expect(m.profit).toBe(6100.25);
		expect(m.cash).toBe(-1900.25);
	});

	it("shows overpayment as a negative remainder", () => {
		const m = jobMoney({ contract_value: 100 }, { ...none, receipts: [{ id: 1, job_id: 1, received_on: TODAY, amount: 150, method: "cash", reference: "", notes: "" }] }, TODAY);
		expect(m.remaining).toBe(-50);
		expect(m.next).toBeNull();
	});

	it("allJobMoney keeps each job's records apart", () => {
		const jobs = [1, 2].map((id) => ({ id, code: "", title: `J${id}`, client_id: null, location: "", status: "won" as const, contract_value: 1000 * id, start_date: null, end_date: null, notes: "", created_at: "" }));
		const map = allJobMoney(jobs, { ...none, receipts: [{ id: 1, job_id: 2, received_on: TODAY, amount: 500, method: "cash", reference: "", notes: "" }] }, TODAY);
		expect(map.get(1)!.received).toBe(0);
		expect(map.get(2)!.remaining).toBe(1500);
	});
});

describe("balances", () => {
	it("worker: earned minus paid, negative when advanced", () => {
		const b = workerBalances(
			[
				{ id: 1, worker_id: 7, job_id: null, worked_on: "2026-12-01", days: 1, amount: 200, notes: "" },
				{ id: 2, worker_id: 7, job_id: null, worked_on: "2026-12-03", days: 0.5, amount: 100, notes: "" },
			],
			[
				{ id: 1, worker_id: 7, paid_on: TODAY, amount: 250, method: "cash", notes: "" },
				{ id: 2, worker_id: 8, paid_on: TODAY, amount: 300, method: "cash", notes: "advance" },
			],
		);
		expect(b.get(7)).toEqual({ days: 1.5, earned: 300, paid: 250, owed: 50, lastWorked: "2026-12-03" });
		expect(b.get(8)!.owed).toBe(-300);
	});

	it("supplier: owed and past-due amounts", () => {
		const b = supplierBalances(
			[
				expense({ supplier_id: 3, amount: 1000, paid: 400, due_on: "2026-12-01" }),
				expense({ id: 2, supplier_id: 3, amount: 500, paid: 0, due_on: "2027-01-01" }),
				expense({ id: 3, supplier_id: null, amount: 999 }),
			],
			TODAY,
		);
		expect(b.get(3)).toEqual({ billed: 1500, paid: 400, owed: 1100, overdue: 600 });
		expect(b.size).toBe(1);
	});

	it("monthTotal filters by month or year prefix", () => {
		const rows = [{ d: "2026-12-01", a: 10 }, { d: "2026-11-30", a: 5 }, { d: "2025-12-01", a: 1 }];
		expect(monthTotal(rows, (r) => r.d, (r) => r.a, "2026-12")).toBe(10);
		expect(monthTotal(rows, (r) => r.d, (r) => r.a, "2026")).toBe(15);
	});
});

describe("management schemas", () => {
	it("has a schema and form fields for every table, and every field is in its schema", () => {
		for (const table of MANAGE_TABLES) {
			expect(MANAGE_SCHEMAS[table], table).toBeDefined();
			expect(FIELDS[table].length, table).toBeGreaterThan(0);
			const schema = MANAGE_SCHEMAS[table] as unknown as { shape?: object; in?: { shape: object } };
			const shape = Object.keys(schema.shape ?? schema.in!.shape);
			expect(FIELDS[table].map((f) => f.name).sort(), table).toEqual(shape.sort());
		}
	});

	it("parses form strings: money with commas, empty optional values to null", () => {
		const r = MANAGE_SCHEMAS.mgmt_jobs.parse({ title: " Villa ", code: "", client_id: "", location: "", status: "lead", contract_value: "1,250,000.555", start_date: "", end_date: "", notes: "" });
		expect(r).toMatchObject({ title: "Villa", client_id: null, contract_value: 1250000.56, start_date: null });
	});

	it("rejects an end date before the start date", () => {
		const r = MANAGE_SCHEMAS.mgmt_jobs.safeParse({ title: "x", status: "won", contract_value: "", client_id: "", start_date: "2026-05-02", end_date: "2026-05-01" });
		expect(r.success).toBe(false);
	});

	it("prices a quote from its items and refuses to send a quote with no price", () => {
		const q = MANAGE_SCHEMAS.mgmt_quotes.parse({
			job_id: "4",
			status: "sent",
			items: [
				{ description: "Limestone 3 cm", unit: "m²", qty: "120", rate: "85.5" },
				{ description: "Labour", unit: "ls", qty: "1", rate: "4000" },
			],
			amount: "1",
		});
		expect(q.amount).toBe(14260);
		expect(quoteTotal(q.items)).toBe(14260);
		expect(MANAGE_SCHEMAS.mgmt_quotes.safeParse({ job_id: "4", status: "sent", items: [], amount: "" }).success).toBe(false);
		expect(MANAGE_SCHEMAS.mgmt_quotes.safeParse({ job_id: "4", status: "draft", items: [], amount: "" }).success).toBe(true);
	});

	it("requires a job for job records and positive payments", () => {
		expect(MANAGE_SCHEMAS.mgmt_receipts.safeParse({ job_id: "", received_on: TODAY, amount: "10", method: "cash" }).success).toBe(false);
		expect(MANAGE_SCHEMAS.mgmt_receipts.safeParse({ job_id: "1", received_on: TODAY, amount: "0", method: "cash" }).success).toBe(false);
		expect(MANAGE_SCHEMAS.mgmt_receipts.safeParse({ job_id: "1", received_on: TODAY, amount: "10", method: "gold" }).success).toBe(false);
		expect(MANAGE_SCHEMAS.mgmt_receipts.safeParse({ job_id: "1", received_on: TODAY, amount: "10", method: "cash" }).success).toBe(true);
	});

	it("allows negative variations but not paid > amount on an expense", () => {
		expect(MANAGE_SCHEMAS.mgmt_variations.parse({ job_id: 1, raised_on: TODAY, description: "less", amount: "-500", status: "approved" }).amount).toBe(-500);
		expect(MANAGE_SCHEMAS.mgmt_expenses.safeParse({ spent_on: TODAY, category: "materials", description: "x", amount: "100", paid: "150" }).success).toBe(false);
		expect(MANAGE_SCHEMAS.mgmt_expenses.parse({ spent_on: TODAY, job_id: "", supplier_id: "", category: "materials", description: "x", amount: "100", paid: "" })).toMatchObject({ job_id: null, paid: 0 });
	});

	it("leaves a work entry's amount empty for the server to price", () => {
		expect(MANAGE_SCHEMAS.mgmt_work_logs.parse({ worker_id: "2", job_id: "", worked_on: TODAY, days: "0.5", amount: "" })).toMatchObject({ days: 0.5, amount: null });
		expect(MANAGE_SCHEMAS.mgmt_work_logs.safeParse({ worker_id: "2", worked_on: TODAY, days: "0", amount: "" }).success).toBe(false);
	});

	it("today() is a Riyadh date", () => {
		expect(today(new Date("2026-12-21T22:30:00Z"))).toBe("2026-12-22");
	});
});
