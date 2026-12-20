"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthInput } from "@/components/auth/auth-input";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IconArrowRight } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import {
  getMe,
  logout,
  resendVerification,
  verifyEmail,
} from "@/lib/api/auth";
import { ApiError, errorMessage } from "@/lib/api/http";
import { OTP_PATTERN, sanitizeOtp } from "@/lib/otp";

const RESEND_COOLDOWN_SECONDS = 45;

export function VerifyEmailView() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void getMe()
      .then((auth) => {
        if (cancelled) return;
        if (auth.user.email_verified) {
          router.replace("/dashboard");
          return;
        }
        setEmail(auth.user.email);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setLoadError(errorMessage(err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [router, reloadKey]);

  const cooling = cooldown > 0;

  useEffect(() => {
    if (!cooling) return;
    const timer = window.setInterval(() => {
      setCooldown((remaining) => (remaining <= 1 ? 0 : remaining - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooling]);

  function handleRetryLoad() {
    setLoading(true);
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmed = code.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setError("Enter the 6-digit code from your email.");
      return;
    }

    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      await verifyEmail(trimmed);
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (resending || cooling) return;
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      await resendVerification();
      setInfo(`A new code was sent to ${email}.`);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError && err.status === 429) {
        setCooldown(RESEND_COOLDOWN_SECONDS);
      }
    } finally {
      setResending(false);
    }
  }

  async function handleLogout() {
    if (loggingOut) return;
    setError(null);
    setLoggingOut(true);
    try {
      await logout();
      router.replace("/login");
    } catch (err) {
      setError(errorMessage(err));
      setLoggingOut(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner
          size="md"
          label="Loading your account"
          className="text-brand-600"
        />
      </div>
    );
  }

  if (loadError) {
    return (
      <div>
        <Alert tone="danger" title="Could not load your account">
          {loadError}
        </Alert>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button onClick={handleRetryLoad}>Retry</Button>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-500 transition-colors hover:text-ink-950"
          >
            <span aria-hidden="true">←</span>
            Back to log in
          </Link>
        </div>
      </div>
    );
  }

  const resendLabel = cooling
    ? `Resend in ${cooldown}s`
    : resending
      ? "Sending…"
      : "Resend code";

  return (
    <div>
      <div>
        <p className="font-mono text-[11px] tracking-[0.16em] text-ink-600 uppercase">
          [ Verify your email ]
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink-950 sm:text-4xl">
          Verify your email.
        </h1>
        <p className="mt-3 text-sm leading-relaxed break-words text-ink-600">
          Enter the 6-digit code we sent to {email}. It expires in 10 minutes.
        </p>
      </div>

      {error ? (
        <Alert tone="danger" className="mt-5">
          {error}
        </Alert>
      ) : null}

      {info ? (
        <Alert tone="success" className="mt-5">
          {info}
        </Alert>
      ) : null}

      <form onSubmit={handleVerify} className="mt-7 space-y-4">
        <Field label="6-digit code" required>
          <AuthInput
            type="text"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            pattern={OTP_PATTERN}
            placeholder="000000"
            value={code}
            onChange={(event) => {
              setCode(sanitizeOtp(event.target.value));
              setError(null);
            }}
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
          {submitting ? "Verifying…" : "Verify email"}
          {!submitting ? (
            <IconArrowRight aria-hidden="true" className="h-4 w-4" />
          ) : null}
        </button>

        <div className="pt-1 text-center">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={resending || cooling}
            onClick={handleResend}
          >
            {resendLabel}
          </Button>
        </div>
      </form>

      <div className="mt-7 border-t border-ink-200 pt-5 text-[13px]">
        <p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            loading={loggingOut}
            disabled={loggingOut}
            onClick={handleLogout}
          >
            Log out and use a different account
          </Button>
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
