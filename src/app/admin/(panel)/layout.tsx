import Link from "next/link";
import type { ReactNode } from "react";
import { AdminNav } from "@/src/components/admin/AdminNav";
import { LangSwitch } from "@/src/components/admin/i18n";
import { requireAdmin } from "@/src/lib/admin/auth";
import { signOut } from "@/src/lib/admin/actions/auth";
import { getLang, getT } from "@/src/lib/admin/i18n-server";

/** Every admin page: signed-in admins only. */
export default async function PanelLayout({ children }: { children: ReactNode }) {
	const [{ user }, lang, t] = await Promise.all([requireAdmin(), getLang(), getT()]);
	return (
		<div className="flex min-h-dvh flex-col md:flex-row">
			<aside className="border-b border-stone-200 bg-white md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:border-e md:border-b-0">
				<div className="flex h-full min-h-0 flex-col gap-4 p-4">
					<Link href="/admin/manage" className="text-lg font-bold">
						{t("MAZ admin", "لوحة تحكم MAZ")}
					</Link>
					<AdminNav />
					<div className="mt-auto grid shrink-0 gap-2 border-t border-stone-100 pt-4 text-sm">
						<LangSwitch />
						<a href={`/${lang}`} target="_blank" rel="noreferrer" className="text-stone-600 hover:underline">
							{t("View the site ↗", "عرض الموقع ↗")}
						</a>
						<span className="truncate text-xs text-stone-400" title={user.email ?? ""}>
							{user.email}
						</span>
						<form action={signOut}>
							<button type="submit" className="text-stone-600 hover:underline">
								{t("Sign out", "تسجيل الخروج")}
							</button>
						</form>
					</div>
				</div>
			</aside>
			<main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
		</div>
	);
}
