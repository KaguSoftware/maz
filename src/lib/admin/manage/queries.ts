import type { SupabaseClient } from "@supabase/supabase-js";
import type {
	ClientRow,
	EventRow,
	ExpenseRow,
	JobRow,
	MaterialRow,
	MilestoneRow,
	QuoteRow,
	ReceiptRow,
	SupplierRow,
	VariationRow,
	WorkLogRow,
	WorkerPaymentRow,
	WorkerRow,
} from "./finance";
import type { Lang } from "../i18n";
import { JOB_STATUS } from "./model";
import { cachedManageRead } from "../cache";

export interface ManageRows {
	mgmt_clients: ClientRow[];
	mgmt_suppliers: SupplierRow[];
	mgmt_workers: WorkerRow[];
	mgmt_jobs: (JobRow & { updated_at: string })[];
	mgmt_quotes: QuoteRow[];
	mgmt_job_events: EventRow[];
	mgmt_variations: VariationRow[];
	mgmt_milestones: MilestoneRow[];
	mgmt_receipts: ReceiptRow[];
	mgmt_materials: MaterialRow[];
	mgmt_expenses: ExpenseRow[];
	mgmt_work_logs: WorkLogRow[];
	mgmt_worker_payments: WorkerPaymentRow[];
}
type Table = keyof ManageRows;

/** Directories are shown by name. */
const BY_NAME: readonly Table[] = ["mgmt_clients", "mgmt_suppliers", "mgmt_workers", "mgmt_materials"];

/**
 * Reads the given management tables in ONE database call (the mgmt_read function), served from
 * the server cache (src/lib/admin/cache.ts) until a management save expires it: no round trip
 * once warm. `job` / `worker` narrow the records to one job or one worker. Admin-only: call
 * behind withAdmin/requireAdmin. Without the secret key it reads uncached as the admin (RLS).
 */
export async function loadManage<K extends Table>(db: SupabaseClient, tables: readonly K[], only: { job?: number; worker?: number } = {}): Promise<Pick<ManageRows, K>> {
	const job = only.job ?? null;
	const worker = only.worker ?? null;
	let data: unknown = await cachedManageRead(tables, job, worker);
	if (data === null) {
		const res = await db.rpc("mgmt_read", { p_tables: tables, p_job_id: job, p_worker_id: worker });
		if (res.error) throw new Error(`[manage] reading ${tables.join(", ")} failed: ${res.error.message}`);
		data = res.data;
	}
	const result = (data ?? {}) as Pick<ManageRows, K>;
	for (const t of tables) {
		result[t] ??= [] as never;
		if (BY_NAME.includes(t)) (result[t] as Array<{ name: string }>).sort((a, b) => a.name.localeCompare(b.name));
	}
	return result;
}

const LEDGER = ["mgmt_jobs", "mgmt_clients", "mgmt_quotes", "mgmt_variations", "mgmt_milestones", "mgmt_receipts", "mgmt_expenses", "mgmt_work_logs"] as const;

/** Everything a money summary needs, in one call. `extra` adds more tables to the same call. */
export async function loadLedger<K extends Table = never>(db: SupabaseClient, extra: readonly K[] = []) {
	const r = await loadManage(db, [...LEDGER, ...extra]);
	return {
		...(r as Pick<ManageRows, K>),
		jobs: r.mgmt_jobs,
		clients: r.mgmt_clients,
		quotes: r.mgmt_quotes,
		variations: r.mgmt_variations,
		milestones: r.mgmt_milestones,
		receipts: r.mgmt_receipts,
		expenses: r.mgmt_expenses,
		workLogs: r.mgmt_work_logs,
	};
}

/** Newest first by a date column, then by id. */
export function newestFirst<T extends { id: number }>(rows: readonly T[], date: (row: T) => string | null): T[] {
	return [...rows].sort((a, b) => (date(b) ?? "").localeCompare(date(a) ?? "") || b.id - a.id);
}

export function jobLabel(job: Pick<JobRow, "code" | "title">): string {
	return job.code ? `${job.code} · ${job.title}` : job.title;
}

export const nameMap = <T extends { id: number }>(rows: readonly T[], label: (row: T) => string) => new Map(rows.map((r) => [r.id, label(r)]));

/** Choices for the Job field: open jobs first, then the rest. */
export function jobOptions(jobs: readonly JobRow[], clients: readonly ClientRow[], lang: Lang = "en") {
	const clientName = nameMap(clients, (c) => c.name);
	const closed = new Set(["completed", "lost", "cancelled"]);
	return [...jobs]
		.sort((a, b) => Number(closed.has(a.status)) - Number(closed.has(b.status)) || b.id - a.id)
		.map((j) => ({
			value: String(j.id),
			label: `${jobLabel(j)}${j.client_id ? ` (${clientName.get(j.client_id) ?? ""})` : ""}${closed.has(j.status) ? ` · ${JOB_STATUS[j.status][lang]}` : ""}`,
		}));
}

export const options = <T extends { id: number }>(rows: readonly T[], label: (row: T) => string) => rows.map((r) => ({ value: String(r.id), label: label(r) }));
