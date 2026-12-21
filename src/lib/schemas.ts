import { z } from "zod";

/**
 * Contact form. Validation failures are reported as keys of
 * `contact.form.errors.*`, so the same schema serves both locales and the
 * server: the form translates the key, the server only needs pass or fail.
 */
export const CONTACT_ERROR_KEYS = [
	"nameRequired",
	"nameShort",
	"emailRequired",
	"emailInvalid",
	"messageRequired",
	"messageShort",
] as const;

export type ContactErrorKey = (typeof CONTACT_ERROR_KEYS)[number];

export function isContactErrorKey(value: unknown): value is ContactErrorKey {
	return typeof value === "string" && (CONTACT_ERROR_KEYS as readonly string[]).includes(value);
}

/** Upper bounds. The inputs carry the same `maxLength`, so a visitor cannot exceed them. */
export const CONTACT_LIMITS = { fullName: 100, email: 254, message: 4000 } as const;

const key = (value: ContactErrorKey) => value;

export const contactFormSchema = z.object({
	fullName: z
		.string()
		.trim()
		.min(1, key("nameRequired"))
		.min(2, key("nameShort"))
		.max(CONTACT_LIMITS.fullName),
	email: z
		.string()
		.trim()
		.min(1, key("emailRequired"))
		.max(CONTACT_LIMITS.email)
		.regex(z.regexes.email, key("emailInvalid")),
	message: z
		.string()
		.trim()
		.min(1, key("messageRequired"))
		.min(10, key("messageShort"))
		.max(CONTACT_LIMITS.message),
	/** Honeypot: hidden from people, so only a bot fills it. Checked in the server action. */
	topic: z.string().max(200).optional(),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;
