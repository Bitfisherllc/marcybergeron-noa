"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { submitContact, type ContactFormState } from "@/app/(site)/contact/actions";
import { FormGuardFields, GuardedFormError } from "@/components/FormGuardFields";

const fieldClass = "mt-2 w-full border border-line bg-paper px-3 py-2 text-sm";

export function ContactForm({
  token,
  artworkId,
  seriesSlug,
  inquiryLabel,
  defaultMessage,
}: {
  token: string;
  artworkId?: string;
  seriesSlug?: string;
  inquiryLabel?: string;
  defaultMessage: string;
}) {
  const initialState: ContactFormState = { attempt: 0, token };
  const [state, action, pending] = useActionState(submitContact, initialState);
  const [dismissedAttempt, setDismissedAttempt] = useState(0);
  const openedAttemptRef = useRef(0);

  const showingSent = Boolean(state.sent) && dismissedAttempt !== state.attempt;

  useEffect(() => {
    if (!state.sent || openedAttemptRef.current === state.attempt) return;
    openedAttemptRef.current = state.attempt;
    window.location.href = state.sent.mailtoHref;
  }, [state.attempt, state.sent]);

  if (showingSent && state.sent) {
    return (
      <div role="status" className="mt-6 space-y-5">
        <p className="text-xs tracking-[0.22em] text-muted uppercase">Email draft ready</p>
        <h3 className="font-serif text-2xl tracking-tight md:text-3xl">Thank you</h3>
        <p className="max-w-prose text-base leading-relaxed text-muted">
          Your message has been saved for the studio, and your email app should open with a prefilled email to{" "}
          <a className="link-quiet text-ink/90" href={`mailto:${state.sent.recipient}`}>
            {state.sent.recipient}
          </a>
          . Please review and click Send in your email app.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <a
            href={state.sent.mailtoHref}
            className="focus-ring inline-flex items-center border border-ink bg-ink px-5 py-3 text-xs tracking-[0.18em] text-paper uppercase hover:bg-ink/90"
          >
            Open email draft
          </a>
          <button
            type="button"
            onClick={() => setDismissedAttempt(state.attempt)}
            className="focus-ring inline-flex items-center border border-line bg-paper px-5 py-3 text-xs tracking-[0.18em] text-ink uppercase hover:bg-black/[0.03]"
          >
            Send another message
          </button>
        </div>
      </div>
    );
  }

  const values = state.values ?? {};

  return (
    <form key={state.attempt} action={action} className="mt-6 space-y-4">
      <GuardedFormError state={state} />
      {artworkId ? <input type="hidden" name="artwork" value={artworkId} /> : null}
      {seriesSlug ? <input type="hidden" name="series" value={seriesSlug} /> : null}
      {inquiryLabel ? <input type="hidden" name="inquiryLabel" value={inquiryLabel} /> : null}
      <label className="block text-sm text-muted">
        Name
        <input name="name" required defaultValue={String(values.name ?? "")} className={fieldClass} />
      </label>
      <label className="block text-sm text-muted">
        Email
        <input name="email" type="email" required defaultValue={String(values.email ?? "")} className={fieldClass} />
      </label>
      <label className="block text-sm text-muted">
        Message
        <textarea
          name="message"
          required
          rows={6}
          defaultValue={values.message !== undefined ? String(values.message) : defaultMessage}
          className={fieldClass}
        />
      </label>
      <FormGuardFields state={state} />
      <button
        className="border border-ink bg-ink px-5 py-3 text-xs tracking-[0.18em] text-paper uppercase disabled:opacity-60"
        type="submit"
        disabled={pending}
      >
        {pending ? "Opening email…" : "Send"}
      </button>
    </form>
  );
}
