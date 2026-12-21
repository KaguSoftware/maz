"use server";

import { Resend } from "resend";
import { contactFormSchema, type ContactFormValues } from "@/src/lib/schemas";
import { createServiceClient } from "@/src/lib/supabase/service";

interface ContactSettings {
	to: string[];
	from: string;
}

/** Recipients and sender, edited in /admin (Settings). A private setting: read with the secret key. */
async function contactSettings(): Promise<ContactSettings | null> {
	const db = createServiceClient();
	if (!db) return null;
	const { data } = await db.from("site_config").select("value").eq("key", "contactForm").maybeSingle();
	const value = data?.value as Partial<ContactSettings> | undefined;
	if (!value || !Array.isArray(value.to) || value.to.length === 0 || typeof value.from !== "string") return null;
	return { to: value.to, from: value.from };
}

export type ContactResult =
	| { success: true }
	| { success: false; error: "invalid" | "unconfigured" | "failed" };

/**
 * Sends the contact form to the site owner. Never throws: every failure comes
 * back as `{ success: false, error }` so the form can show its "failed" state.
 * Logs carry a reason only, never the visitor's name, address or message.
 */
export async function sendContactEmail(data: ContactFormValues): Promise<ContactResult> {
	// A server action is a public endpoint: validate again, whatever the client did.
	const result = contactFormSchema.safeParse(data);
	if (!result.success) {
		return { success: false, error: "invalid" };
	}

	const { fullName, email, message, topic } = result.data;

	// Honeypot filled: a bot. Answer as if it worked and send nothing.
	if (topic) {
		return { success: true };
	}

	const apiKey = process.env.RESEND_API_KEY;
	if (!apiKey) {
		console.error("[contact] RESEND_API_KEY is not set, the message was not sent.");
		return { success: false, error: "unconfigured" };
	}
	const settings = await contactSettings();
	if (!settings) {
		console.error("[contact] No contact-form recipients (SUPABASE_SECRET_KEY or the contactForm setting is missing).");
		return { success: false, error: "unconfigured" };
	}

	try {
		// Created per call: a missing key must not break the module at import time.
		const resend = new Resend(apiKey);
		const { error } = await resend.emails.send({
			from: settings.from,
			to: settings.to,
			replyTo: email,
			subject: `New message from ${fullName.replace(/\s+/g, " ")}`,
			text: `Name: ${fullName}\nEmail: ${email}\n\nMessage:\n${message}`,
		});

		if (error) {
			console.error(`[contact] Resend rejected the message (${error.name}).`);
			return { success: false, error: "failed" };
		}

		return { success: true };
	} catch {
		console.error("[contact] Sending failed before Resend answered.");
		return { success: false, error: "failed" };
	}
}
