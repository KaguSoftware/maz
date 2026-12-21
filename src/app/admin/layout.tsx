import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LangProvider } from "@/src/components/admin/i18n";
import { dirOf } from "@/src/lib/admin/i18n";
import { getLang } from "@/src/lib/admin/i18n-server";
import "./admin.css";

export async function generateMetadata(): Promise<Metadata> {
	const lang = await getLang();
	return {
		title: lang === "ar" ? { default: "لوحة التحكم", template: "%s | لوحة تحكم MAZ" } : { default: "Admin", template: "%s | MAZ admin" },
		robots: { index: false, follow: false },
	};
}

/** Root layout for /admin: separate from the public site's [locale] layout. Language comes from a cookie. */
export default async function AdminRootLayout({ children }: { children: ReactNode }) {
	const lang = await getLang();
	return (
		<html lang={lang} dir={dirOf(lang)}>
			<body className="min-h-dvh antialiased">
				<LangProvider lang={lang}>{children}</LangProvider>
			</body>
		</html>
	);
}
