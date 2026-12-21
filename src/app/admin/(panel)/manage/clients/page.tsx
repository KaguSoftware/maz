import type { Metadata } from "next";
import { RecordTable } from "@/src/components/admin/manage/RecordTable";
import { PageHeader } from "@/src/components/admin/ui";
import { withAdmin } from "@/src/lib/admin/auth";
import { allJobMoney, isContracted } from "@/src/lib/admin/manage/finance";
import { getT } from "@/src/lib/admin/i18n-server";
import { today } from "@/src/lib/admin/manage/model";
import { loadLedger } from "@/src/lib/admin/manage/queries";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Clients", "العملاء") };
}

export default async function ClientsPage() {
	const ledger = await withAdmin((db) => loadLedger(db));
	const t = await getT();
	const { clients, jobs } = ledger;
	const money = allJobMoney(jobs, ledger, today());

	return (
		<>
			<PageHeader
				title={t("Clients", "العملاء")}
				description={t(
					"Everyone you have priced or built for, with what they have signed, paid and still owe.",
					"كل من سعّرت له أو نفّذت له عملًا، مع ما وقّعه ودفعه وما بقي عليه.",
				)}
			/>
			<RecordTable
				table="mgmt_clients"
				search
				empty={t("No clients yet.", "لا يوجد عملاء بعد.")}
				columns={[
					{ key: "name", label: t("Name", "الاسم") },
					{ key: "company", label: t("Company", "الشركة") },
					{ key: "phone", label: t("Phone", "الجوال") },
					{ key: "jobs", label: t("Jobs", "المشاريع"), type: "number" },
					{ key: "signed", label: t("Signed work", "الأعمال الموقّعة"), type: "money", total: true },
					{ key: "received", label: t("Paid you", "المدفوع لك"), type: "money", total: true },
					{ key: "remaining", label: t("Still owes", "المتبقي عليه"), type: "money", total: true, signed: true },
				]}
				rows={clients.map((c) => {
					const theirs = jobs.filter((j) => j.client_id === c.id);
					const signed = theirs.filter((j) => isContracted(j.status)).map((j) => money.get(j.id)!);
					return {
						...c,
						jobs: theirs.length,
						signed: signed.reduce((s, m) => s + m.total, 0),
						received: theirs.reduce((s, j) => s + money.get(j.id)!.received, 0),
						remaining: signed.reduce((s, m) => s + m.remaining, 0),
					};
				})}
			/>
		</>
	);
}
