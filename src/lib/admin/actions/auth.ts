"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/src/lib/supabase/server";
import { getLang, getT } from "@/src/lib/admin/i18n-server";
import { issueText } from "@/src/lib/admin/schemas";

export interface SignInState {
	error?: string;
}

const credentials = z.object({
	email: z.email().max(254),
	password: z.string().min(1).max(200),
});

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
	const t = await getT();
	const parsed = credentials.safeParse({ email: formData.get("email"), password: formData.get("password") });
	if (!parsed.success) return { error: t("Enter your email address and password.", "أدخل بريدك الإلكتروني وكلمة المرور.") };

	const db = await createClient();
	const { error } = await db.auth.signInWithPassword(parsed.data);
	if (error) return { error: t("That email and password do not match an account.", "البريد الإلكتروني وكلمة المرور لا يطابقان أي حساب.") };

	const { data: isAdmin } = await db.rpc("is_admin");
	if (isAdmin !== true) {
		await db.auth.signOut();
		return { error: t("This account does not have admin access.", "ليس لهذا الحساب صلاحية الدخول إلى لوحة التحكم.") };
	}
	redirect("/admin/manage");
}

export async function signOut(): Promise<void> {
	const db = await createClient();
	await db.auth.signOut();
	redirect("/admin/login");
}

const newPassword = z.object({
	password: z.string().min(12, "Use at least 12 characters.").max(200),
	confirm: z.string(),
});

export async function changePassword(input: { password: string; confirm: string }): Promise<{ ok: true } | { ok: false; error: string }> {
	const [lang, t] = await Promise.all([getLang(), getT()]);
	const parsed = newPassword.safeParse(input);
	if (!parsed.success) {
		const message = parsed.error.issues[0]?.message;
		return { ok: false, error: message ? issueText(message, lang) : t("Invalid password.", "كلمة المرور غير صالحة.") };
	}
	if (parsed.data.password !== parsed.data.confirm) return { ok: false, error: t("The two passwords do not match.", "كلمتا المرور غير متطابقتين.") };
	const db = await createClient();
	const { data } = await db.auth.getUser();
	if (!data.user) return { ok: false, error: t("Your session has ended. Sign in again.", "انتهت جلستك. سجّل الدخول مرة أخرى.") };
	const { error } = await db.auth.updateUser({ password: parsed.data.password });
	if (error) {
		if (error.code === "same_password") return { ok: false, error: t(error.message, "اختر كلمة مرور مختلفة عن الحالية.") };
		if (error.code === "weak_password") return { ok: false, error: t(error.message, "كلمة المرور هذه ضعيفة. اختر كلمة أقوى.") };
		return { ok: false, error: error.message };
	}
	return { ok: true };
}
