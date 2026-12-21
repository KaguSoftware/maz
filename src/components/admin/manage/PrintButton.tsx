"use client";

import { useT } from "../i18n";

export function PrintButton() {
	const t = useT();
	return (
		<button type="button" onClick={() => window.print()} className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700">
			{t("Print / save as PDF", "طباعة / حفظ بصيغة PDF")}
		</button>
	);
}
