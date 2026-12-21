import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/src/components/admin/LoginForm";
import { getAdminSession } from "@/src/lib/admin/auth";
import { getT } from "@/src/lib/admin/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t("Sign in", "تسجيل الدخول") };
}

export default async function LoginPage() {
	const [{ isAdmin }, t] = await Promise.all([getAdminSession(), getT()]);
	if (isAdmin) redirect("/admin/manage");
	return (
		<main className="flex min-h-dvh items-center justify-center p-4">
			<div className="w-full max-w-sm rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
				<h1 className="text-xl font-bold">{t("MAZ admin", "لوحة تحكم MAZ")}</h1>
				<p className="mt-1 mb-5 text-sm text-stone-500">{t("Sign in to edit the website.", "سجّل الدخول لتعديل الموقع.")}</p>
				<LoginForm />
			</div>
		</main>
	);
}
