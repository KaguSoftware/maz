"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, createContext, useContext, useMemo, useTransition } from "react";
import { setAdminLang } from "@/src/lib/admin/actions/lang";
import { type Lang, translator } from "@/src/lib/admin/i18n";
import { cn as cx } from "@/src/lib/cn";

const LangContext = createContext<Lang>("en");

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
	return <LangContext value={lang}>{children}</LangContext>;
}

export const useLang = () => useContext(LangContext);

/** const t = useT(); t("Save", "حفظ") */
export function useT() {
	const lang = useLang();
	return useMemo(() => translator(lang), [lang]);
}

/** English / العربية switch for the sidebar. */
export function LangSwitch() {
	const lang = useLang();
	const router = useRouter();
	const [pending, startTransition] = useTransition();
	const choose = (next: Lang) => {
		if (next === lang) return;
		startTransition(async () => {
			await setAdminLang(next);
			router.refresh();
		});
	};
	const options: Array<{ value: Lang; label: string }> = [
		{ value: "en", label: "English" },
		{ value: "ar", label: "العربية" },
	];
	return (
		<div role="group" aria-label={lang === "ar" ? "لغة لوحة التحكم" : "Admin language"} aria-busy={pending || undefined} className="grid grid-cols-2 gap-1 rounded-lg bg-stone-100 p-1">
			{options.map((o) => (
				<button
					key={o.value}
					type="button"
					lang={o.value}
					onClick={() => choose(o.value)}
					aria-pressed={o.value === lang}
					disabled={pending}
					className={cx(
						"rounded-md px-2 py-1 text-xs font-medium transition disabled:opacity-60",
						o.value === lang ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-900",
					)}
				>
					{o.label}
				</button>
			))}
		</div>
	);
}
