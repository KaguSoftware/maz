"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { sendContactEmail } from "@/src/app/actions";
import { Button } from "@/src/components/ui/Button";
import { Highlight } from "@/src/components/ui/Highlight";
import { cn } from "@/src/lib/cn";
import {
	CONTACT_LIMITS,
	contactFormSchema,
	isContactErrorKey,
	type ContactErrorKey,
	type ContactFormValues,
} from "@/src/lib/schemas";

type Status = "idle" | "sending" | "sent" | "failed";
type FieldName = "fullName" | "email" | "message";

/** Shown if the schema ever reports something that is not one of the translated keys. */
const FALLBACK_ERROR: Record<FieldName, ContactErrorKey> = {
	fullName: "nameRequired",
	email: "emailInvalid",
	message: "messageRequired",
};

const EASE = [0.16, 1, 0.3, 1] as const;

const control =
	"w-full rounded-photo-sm border-[1.5px] border-soft bg-transparent px-4 text-[1.05rem] font-medium text-on-surface " +
	"placeholder:font-normal placeholder:text-soft " +
	"transition-[border-color,box-shadow,opacity] duration-200 ease-out hover:border-on-surface focus-visible:border-on-surface " +
	"aria-invalid:border-on-surface aria-invalid:shadow-[inset_0_0_0_1.5px_var(--on-surface)] read-only:opacity-60";

interface FieldProps {
	id: string;
	label: string;
	error?: string;
	children: ReactNode;
}

/** Label above, control, error below. The error line keeps its height so the form does not jump. */
function Field({ id, label, error, children }: FieldProps) {
	return (
		<div className="grid gap-2">
			<label htmlFor={id} className="justify-self-start leading-[1.3] font-bold">
				{label}
			</label>
			{children}
			<p
				id={`${id}-error`}
				className="flex min-h-6 items-baseline gap-2 text-[0.95rem] leading-[1.5] font-semibold"
			>
				{error ? (
					<>
						<span
							aria-hidden
							className="size-2 shrink-0 -translate-y-px rounded-full bg-trade-reno"
						/>
						{error}
					</>
				) : null}
			</p>
		</div>
	);
}

/**
 * The contact form: name, email, message. Validates on blur, then as you type.
 * States: idle, inline errors, sending, sent (replaces the form), failed
 * (message and retry, the fields keep what was typed).
 */
export function ContactForm({ whatsappHref, whatsappLabel }: { whatsappHref: string; whatsappLabel: string }) {
	const t = useTranslations("contact.form");
	const id = useId();
	const [status, setStatus] = useState<Status>("idle");
	const sentRef = useRef<HTMLHeadingElement>(null);
	const actionsRef = useRef<HTMLDivElement>(null);
	const startOver = useRef(false);

	const {
		register,
		handleSubmit,
		reset,
		setFocus,
		formState: { errors },
	} = useForm<ContactFormValues>({
		resolver: zodResolver(contactFormSchema),
		mode: "onTouched",
		defaultValues: { fullName: "", email: "", message: "", topic: "" },
	});

	// Focus follows the state: the confirmation when the form is replaced, the
	// retry button after a failure, the first field when starting over.
	useEffect(() => {
		if (status === "sent") {
			sentRef.current?.focus();
		} else if (status === "failed") {
			actionsRef.current?.querySelector("button")?.focus();
		} else if (status === "idle" && startOver.current) {
			startOver.current = false;
			setFocus("fullName");
		}
	}, [status, setFocus]);

	const onSubmit = handleSubmit(async (values) => {
		setStatus("sending");
		let sent = false;
		try {
			sent = (await sendContactEmail(values)).success;
		} catch {
			// Network failure or the action itself is unreachable.
		}
		if (sent) {
			reset();
			setStatus("sent");
		} else {
			setStatus("failed");
		}
	});

	const errorText = (field: FieldName) => {
		const message = errors[field]?.message;
		if (!message) return undefined;
		return t(`errors.${isContactErrorKey(message) ? message : FALLBACK_ERROR[field]}`);
	};

	const a11y = (field: FieldName, fieldId: string) => ({
		"aria-invalid": errors[field] ? (true as const) : undefined,
		"aria-describedby": errors[field] ? `${fieldId}-error` : undefined,
	});

	if (status === "sent") {
		return (
			<motion.div
				initial={{ opacity: 0, y: 16 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ duration: 0.7, ease: EASE }}
				className="grid justify-items-start gap-4"
			>
				<h3 ref={sentRef} tabIndex={-1} className="t-display text-title">
					<Highlight trade="Hardscape">{t("sent.title")}</Highlight>
				</h3>
				<p className="text-lead font-medium text-soft">{t("sent.line")}</p>
				<Button
					variant="outline"
					className="mt-3"
					onClick={() => {
						startOver.current = true;
						setStatus("idle");
					}}
				>
					{t("sent.again")}
				</Button>
			</motion.div>
		);
	}

	const sending = status === "sending";
	const nameId = `${id}-name`;
	const emailId = `${id}-email`;
	const messageId = `${id}-message`;

	return (
		<form onSubmit={onSubmit} noValidate className="grid gap-3">
			<Field id={nameId} label={t("fields.fullName.label")} error={errorText("fullName")}>
				<input
					id={nameId}
					type="text"
					autoComplete="name"
					required
					readOnly={sending}
					maxLength={CONTACT_LIMITS.fullName}
					placeholder={t("fields.fullName.placeholder")}
					className={cn(control, "min-h-[56px]")}
					{...a11y("fullName", nameId)}
					{...register("fullName")}
				/>
			</Field>

			<Field id={emailId} label={t("fields.email.label")} error={errorText("email")}>
				<input
					id={emailId}
					type="email"
					inputMode="email"
					autoComplete="email"
					autoCapitalize="none"
					spellCheck={false}
					dir="ltr"
					required
					readOnly={sending}
					maxLength={CONTACT_LIMITS.email}
					placeholder={t("fields.email.placeholder")}
					className={cn(control, "min-h-[56px] rtl:text-right")}
					{...a11y("email", emailId)}
					{...register("email")}
				/>
			</Field>

			<Field id={messageId} label={t("fields.message.label")} error={errorText("message")}>
				<textarea
					id={messageId}
					rows={5}
					required
					readOnly={sending}
					maxLength={CONTACT_LIMITS.message}
					placeholder={t("fields.message.placeholder")}
					className={cn(control, "min-h-[168px] resize-y py-3.5 leading-[1.6]")}
					{...a11y("message", messageId)}
					{...register("message")}
				/>
			</Field>

			{/* Honeypot: off screen, out of the tab order and the accessibility tree */}
			<div aria-hidden className="sr-only">
				<label htmlFor={`${id}-topic`}>Topic (leave this empty)</label>
				<input id={`${id}-topic`} type="text" tabIndex={-1} autoComplete="off" {...register("topic")} />
			</div>

			{/* One polite live region for the whole form */}
			<div role="status" aria-live="polite">
				{sending ? <span className="sr-only">{t("sending")}</span> : null}
				{status === "failed" ? (
					<motion.p
						initial={{ opacity: 0, y: 8 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.5, ease: EASE }}
						className="mb-5 flex items-baseline gap-3 text-[1.05rem] leading-[1.5]"
					>
						<span aria-hidden className="size-2.5 shrink-0 rounded-full bg-trade-reno" />
						<span>
							<b className="block">{t("failed.title")}</b>{" "}
							<span className="font-medium text-soft">{t("failed.line")}</span>
						</span>
					</motion.p>
				) : null}
			</div>

			<div ref={actionsRef} className="flex flex-wrap gap-2.5">
				<Button type="submit" disabled={sending} aria-busy={sending} arrow={!sending}>
					{sending ? t("sending") : status === "failed" ? t("failed.retry") : t("submit")}
				</Button>
				{status === "failed" ? (
					<Button href={whatsappHref} variant="outline">
						{whatsappLabel}
					</Button>
				) : null}
			</div>
		</form>
	);
}
