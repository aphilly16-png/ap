"use client";

import { useState } from "react";
import { submitOnboarding } from "@/app/onboard/actions";

type FieldError = string | null;

interface State {
  fullName: FieldError;
  dateOfBirth: FieldError;
  addressLine1: FieldError;
  postcode: FieldError;
  phone: FieldError;
  email: FieldError;
  consent: FieldError;
  signature: FieldError;
  licenceFront: FieldError;
  licenceBack: FieldError;
}

const empty: State = {
  fullName: null, dateOfBirth: null, addressLine1: null, postcode: null,
  phone: null, email: null, consent: null, signature: null,
  licenceFront: null, licenceBack: null,
};

export function OnboardForm() {
  const [errors, setErrors] = useState<State>(empty);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const nextErrors: State = { ...empty };
    const required: (keyof State)[] = [
      "fullName", "dateOfBirth", "addressLine1", "postcode", "phone", "email", "signature", "licenceFront", "licenceBack",
    ];
    for (const key of required) {
      const v = fd.get(key);
      if (!v || (v instanceof File && v.size === 0)) {
        nextErrors[key] = "Required";
      }
    }
    if (!fd.get("consent")) nextErrors.consent = "You must tick the consent box to continue.";
    const email = String(fd.get("email") ?? "");
    if (email && !/.+@.+\..+/.test(email)) nextErrors.email = "Please enter a valid email address.";

    if (Object.values(nextErrors).some(Boolean)) {
      setErrors(nextErrors);
      // Move focus to first invalid field
      const first = Object.entries(nextErrors).find(([, v]) => v)?.[0];
      if (first) document.getElementById(first)?.focus();
      return;
    }

    setSubmitting(true);
    await submitOnboarding(fd);
    setSubmitted(true);
    setSubmitting(false);
  }

  if (submitted) {
    return (
      <div role="status" className="rounded bg-emerald-50 border border-emerald-700 p-4 text-emerald-900">
        <h2 className="font-semibold">Thank you.</h2>
        <p>We've received your details. You'll get an email within one business day once we've verified them.</p>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} aria-describedby="form-help">
      <p id="form-help" className="sr-only">All fields marked required must be completed.</p>

      <Field id="fullName" label="Full name (as on licence)" error={errors.fullName}>
        <input id="fullName" name="fullName" type="text" autoComplete="name" required className="input" />
      </Field>

      <Field id="dateOfBirth" label="Date of birth" error={errors.dateOfBirth}>
        <input id="dateOfBirth" name="dateOfBirth" type="date" autoComplete="bday" required className="input" />
      </Field>

      <Field id="addressLine1" label="Address line 1" error={errors.addressLine1}>
        <input id="addressLine1" name="addressLine1" type="text" autoComplete="address-line1" required className="input" />
      </Field>

      <Field id="postcode" label="Postcode" error={errors.postcode}>
        <input id="postcode" name="postcode" type="text" autoComplete="postal-code" required className="input" />
      </Field>

      <Field id="phone" label="Phone" error={errors.phone}>
        <input id="phone" name="phone" type="tel" autoComplete="tel" required className="input" />
      </Field>

      <Field id="email" label="Email" error={errors.email}>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" />
      </Field>

      <Field id="licenceFront" label="Driving licence — front" error={errors.licenceFront} hint="Photo of the front of your UK driving licence.">
        <input id="licenceFront" name="licenceFront" type="file" accept="image/*" capture="environment" required className="input" />
      </Field>

      <Field id="licenceBack" label="Driving licence — back" error={errors.licenceBack}>
        <input id="licenceBack" name="licenceBack" type="file" accept="image/*" capture="environment" required className="input" />
      </Field>

      <Field id="signature" label="Signature (type your full name)" error={errors.signature} hint="Typing your name here is your electronic signature.">
        <input id="signature" name="signature" type="text" required className="input" />
      </Field>

      <fieldset className="mt-4">
        <legend className="font-semibold">Consent</legend>
        <label className="flex items-start gap-2 mt-2">
          <input id="consent" name="consent" type="checkbox" className="mt-1" aria-describedby={errors.consent ? "consent-error" : undefined} aria-invalid={!!errors.consent} />
          <span>
            I consent to SalvageHire processing my personal data — including my driving licence images —
            for identity verification and hire administration. I understand my rights under UK GDPR and
            that I can request erasure at any time.
          </span>
        </label>
        {errors.consent ? <p id="consent-error" role="alert" className="mt-1 text-sm text-red-700">{errors.consent}</p> : null}
      </fieldset>

      <button
        type="submit"
        disabled={submitting}
        className="mt-6 rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
      >
        {submitting ? "Submitting…" : "Submit for verification"}
      </button>

      <style>{`.input { display:block; width:100%; border:1px solid #94a3b8; border-radius:4px; padding:8px; margin-top:4px; }`}</style>
    </form>
  );
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error: FieldError; hint?: string; children: React.ReactNode }) {
  const descId = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="mt-3">
      <label htmlFor={id} className="block font-medium">
        {label} <span className="text-red-700" aria-hidden>*</span>
        <span className="sr-only"> required</span>
      </label>
      {hint && !error ? <p id={`${id}-hint`} className="text-sm text-slate-600">{hint}</p> : null}
      {/* clone children with aria-* attached via wrapping span is fragile — rely on FormControl descendants having matching ids */}
      <div aria-describedby={descId} aria-invalid={!!error}>{children}</div>
      {error ? <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
