"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthInput } from "@/components/auth/auth-input";
import { AuthDivider, GoogleButton } from "@/components/auth/google-button";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { IconArrowRight } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import { register } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/http";

export function RegisterForm() {
  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "1";
  const router = useRouter();
  const [firmName, setFirmName] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setSubmitting(true);
    try {
      const auth = await register({
        firm_name: firmName,
        full_name: fullName,
        email,
        password,
      });
      router.replace(
        auth.user.email_verified ? "/dashboard" : "/verify-email",
      );
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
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
          Start collecting client documents in one calm, organized place.
        </p>
      </div>

      {error ? (
        <Alert tone="danger" title="Could not create your account" className="mt-5">
          {error}
        </Alert>
      ) : null}

      {googleEnabled ? (
        <div className="mt-7">
          <GoogleButton />
          <AuthDivider />
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className={googleEnabled ? "space-y-4" : "mt-7 space-y-4"}
      >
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

        <Field label="Your name" required>
          <AuthInput
            type="text"
            name="full_name"
            autoComplete="name"
            placeholder="Dana Whitfield"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            disabled={submitting}
          />
        </Field>

        <Field label="Work email" required>
          <AuthInput
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@yourfirm.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
          />
        </Field>

        <Field label="Password" hint="Use at least 8 characters." required>
          <AuthInput
            type="password"
            name="password"
            autoComplete="new-password"
            placeholder="Create a password"
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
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
          {submitting ? "Creating account…" : "Create firm account"}
          {!submitting ? (
            <IconArrowRight aria-hidden="true" className="h-4 w-4" />
          ) : null}
        </button>
      </form>

      <div className="mt-7 border-t border-ink-200 pt-5 text-[13px]">
        <p className="text-ink-600">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-ink-950 underline decoration-accent-500 decoration-2 underline-offset-4 transition-colors hover:decoration-ink-950"
          >
            Log in
          </Link>
        </p>
        <p className="mt-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-medium text-ink-500 transition-colors hover:text-ink-950"
          >
            <span aria-hidden="true">←</span>
            Back to home
          </Link>
        </p>
      </div>
    </div>
  );
}
