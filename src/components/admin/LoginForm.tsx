"use client";

import { useActionState } from "react";
import { type SignInState, signIn } from "@/src/lib/admin/actions/auth";
import { useT } from "./i18n";

export function LoginForm() {
	const t = useT();
	const [state, action, pending] = useActionState<SignInState, FormData>(signIn, {});
	return (
		<form action={action} className="grid gap-4">
			<div className="grid gap-1">
				<label htmlFor="email" className="text-xs font-medium text-stone-600">
					{t("Email", "البريد الإلكتروني")}
				</label>
				<input id="email" name="email" type="email" dir="ltr" autoComplete="username" required className="rounded-lg border border-stone-300 px-3 py-2 text-sm" />
			</div>
			<div className="grid gap-1">
				<label htmlFor="password" className="text-xs font-medium text-stone-600">
					{t("Password", "كلمة المرور")}
				</label>
				<input id="password" name="password" type="password" autoComplete="current-password" required className="rounded-lg border border-stone-300 px-3 py-2 text-sm" />
			</div>
			{state.error ? (
				<p role="alert" className="text-sm font-medium text-red-700">
					{state.error}
				</p>
			) : null}
			<button type="submit" disabled={pending} className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-50">
				{pending ? t("Signing in…", "جارٍ تسجيل الدخول…") : t("Sign in", "تسجيل الدخول")}
			</button>
		</form>
	);
}
