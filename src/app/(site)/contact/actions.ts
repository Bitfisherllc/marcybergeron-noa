"use server";

import { nanoid } from "nanoid";
import { revalidatePath } from "next/cache";
import { contactMessage } from "@/db/schema";
import { getDb } from "@/db";
import { checkFormSubmission, createFormToken, formValues, logBlockedSubmission } from "@/lib/formGuard";
import type { GuardedFormError, GuardedFormState } from "@/lib/formGuardTypes";
import { CONTACT, SITE_NAME } from "@/lib/site";
import { verifyTurnstile } from "@/lib/turnstile";

export type ContactSentDraft = {
  mailtoHref: string;
  recipient: string;
  subject: string;
};

export type ContactFormState = GuardedFormState & {
  sent?: ContactSentDraft;
};

function buildContactMailto(opts: {
  to: string;
  name: string;
  email: string;
  message: string;
  inquiryLabel?: string;
}): ContactSentDraft {
  const subject = opts.inquiryLabel?.trim()
    ? `Inquiry: ${opts.inquiryLabel.trim()} — from ${opts.name}`
    : `Message from ${opts.name} — ${SITE_NAME}`;
  const body = [`Name: ${opts.name}`, `Email: ${opts.email}`, "", opts.message].join("\r\n");
  const mailtoHref = `mailto:${opts.to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { mailtoHref, recipient: opts.to, subject };
}

export async function submitContact(prev: ContactFormState, formData: FormData): Promise<ContactFormState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  const inquiryLabel = String(formData.get("inquiryLabel") ?? "").trim();

  const retry = (error: GuardedFormError): ContactFormState => ({
    attempt: prev.attempt + 1,
    token: createFormToken(),
    error,
    values: formValues(formData, ["name", "email", "message"]),
  });

  if (!name || !email || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return retry("fields");

  const draft = buildContactMailto({
    to: CONTACT.email,
    name,
    email,
    message,
    inquiryLabel,
  });

  const guard = await checkFormSubmission(formData, { form: "contact", name, text: [message, email] });
  if (guard === "spam") {
    logBlockedSubmission("contact", "spam");
    return {
      attempt: prev.attempt + 1,
      token: createFormToken(),
      sent: draft,
    };
  }
  if (guard !== "ok") return retry(guard);
  if (!(await verifyTurnstile(formData))) return retry("turnstile");

  await getDb().insert(contactMessage).values({
    id: nanoid(),
    name,
    email,
    message,
    createdAt: new Date(),
  });

  revalidatePath("/admin/contact");
  revalidatePath("/admin/inbox");
  revalidatePath("/admin");

  return {
    attempt: prev.attempt + 1,
    token: createFormToken(),
    sent: draft,
  };
}
