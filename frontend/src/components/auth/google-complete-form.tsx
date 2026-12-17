"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthInput } from "@/components/auth/auth-input";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { IconArrowRight } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import { completeGoogleSignup, getGooglePending } from "@/lib/api/auth";
import type { GooglePending } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/http";

export function GoogleCompleteForm() {
  const router = useRouter();
  const [pending, setPending] = useState<GooglePending | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [firmName, setFirmName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getGooglePending()
      .then((result) => {
        if (cancelled) return;
        setPending(result);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setSubmitting(true);
    try {
      await completeGoogleSignup({ firm_name: firmName });
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  }

  const backToLogin = (
    <div className="mt-7 border-t border-ink-200 pt-5 text-[13px]">
      <p>
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-medium text-ink-500 transition-colors hover:text-ink-950"
        >
          <span aria-hidden="true">←</span>
          Back to log in
        </Link>
      </p>
    </div>
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <Spinner
          size="md"
          label="Loading your Google sign-up"
          className="text-brand-600"
        />
      </div>
    );
  }

  if (loadError || !pending) {
    return (
      <div>
        <Alert tone="danger" className="mt-2">
          Your Google sign-up expired. Go back to log in and try again.
        </Alert>
        {backToLogin}
      </div>
    );
  }

  return (
    <div>
      <div>
        <p className="font-mono text-[11px] tracking-[0.16em] text-ink-600 uppercase">
          [ New firm ]
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink-950 sm:text-4xl">
          Create your firm account.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-600">
          Signing up as {pending.full_name} · {pending.email}
        </p>
      </div>

      {error ? (
        <Alert
          tone="danger"
          title="Could not create your account"
          className="mt-5"
        >
          {error}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <Field
          label="Firm name"
          hint="Clients see this name on their upload page."
          required
        >
          <AuthInput
            type="text"
            name="firm_name"
            autoComplete="organization"
            placeholder="Bright Books Bookkeeping"
            value={firmName}
            onChange={(event) => setFirmName(event.target.value)}
            disabled={submitting}
          />
        </Field>

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting || undefined}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-700 px-6 text-sm font-medium text-paper transition-colors duration-150 hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting ? <Spinner size="sm" /> : null}
          {submitting ? "Creating account…" : "Complete sign up"}
          {!submitting ? (
            <IconArrowRight aria-hidden="true" className="h-4 w-4" />
          ) : null}
        </button>
      </form>

      {backToLogin}
    </div>
  );
}
