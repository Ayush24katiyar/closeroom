"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { AuthInput } from "@/components/auth/auth-input";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IconArrowRight } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import { forgotPassword, resetPassword } from "@/lib/api/auth";
import { ApiError, errorMessage } from "@/lib/api/http";
import { OTP_PATTERN, sanitizeOtp } from "@/lib/otp";

const RESEND_COOLDOWN_SECONDS = 45;

type Step = 1 | 2 | 3;

export function ForgotPasswordForm() {
  const [step, setStep] = useState<Step>(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const cooling = cooldown > 0;

  useEffect(() => {
    if (!cooling) return;
    const timer = window.setInterval(() => {
      setCooldown((remaining) => (remaining <= 1 ? 0 : remaining - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooling]);

  async function handleSendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setSubmitting(true);
    try {
      await forgotPassword({ email: email.trim() });
      setCode("");
      setNewPassword("");
      setConfirmPassword("");
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStep(2);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendCode() {
    if (resending || cooling) return;
    setError(null);
    setResending(true);
    try {
      await forgotPassword({ email: email.trim() });
      setCode("");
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

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setConfirmError(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setConfirmError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword({
        email: email.trim(),
        code: code.trim(),
        new_password: newPassword,
      });
      setStep(3);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  function handleTryDifferentEmail() {
    setStep(1);
    setCode("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
    setConfirmError(null);
    setCooldown(0);
  }

  const resendLabel = cooling
    ? `Resend in ${cooldown}s`
    : resending
      ? "Sending…"
      : "Resend code";

  const submitButtonStyles =
    "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-700 px-6 text-sm font-medium text-paper transition-colors duration-150 hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-70";

  return (
    <div>
      <div>
        <p className="font-mono text-[11px] tracking-[0.16em] text-ink-600 uppercase">
          [ Reset password ]
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink-950 sm:text-4xl">
          Forgot your password?
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-600">
          {step === 3
            ? "Your password has been updated."
            : "We'll send you a 6-digit code to reset it."}
        </p>
      </div>

      {step === 1 ? (
        <>
          {error ? (
            <Alert tone="danger" className="mt-5">
              {error}
            </Alert>
          ) : null}

          <form onSubmit={handleSendCode} className="mt-7 space-y-4">
            <Field label="Email" required>
              <AuthInput
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@yourfirm.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError(null);
                }}
                disabled={submitting}
              />
            </Field>

            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting || undefined}
              className={submitButtonStyles}
            >
              {submitting ? <Spinner size="sm" /> : null}
              {submitting ? "Sending code…" : "Send reset code"}
              {!submitting ? (
                <IconArrowRight aria-hidden="true" className="h-4 w-4" />
              ) : null}
            </button>
          </form>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <Alert tone="info" className="mt-5">
            If an account exists for {email.trim()}, we sent a 6-digit code. It
            expires in 10 minutes.
          </Alert>

          {error ? (
            <Alert tone="danger" className="mt-4">
              {error}
            </Alert>
          ) : null}

          <form onSubmit={handleReset} className="mt-5 space-y-4">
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

            <Field label="New password" hint="At least 8 characters." required>
              <AuthInput
                type="password"
                name="new_password"
                autoComplete="new-password"
                placeholder="Create a new password"
                minLength={8}
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  setError(null);
                  setConfirmError(null);
                }}
                disabled={submitting}
              />
            </Field>

            <Field
              label="Confirm new password"
              error={confirmError}
              required
            >
              <AuthInput
                type="password"
                name="confirm_password"
                autoComplete="new-password"
                placeholder="Repeat your new password"
                minLength={8}
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setError(null);
                  setConfirmError(null);
                }}
                disabled={submitting}
              />
            </Field>

            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting || undefined}
              className={submitButtonStyles}
            >
              {submitting ? <Spinner size="sm" /> : null}
              {submitting ? "Resetting…" : "Reset password"}
              {!submitting ? (
                <IconArrowRight aria-hidden="true" className="h-4 w-4" />
              ) : null}
            </button>
            <div className="pt-1 text-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={resending || cooling || submitting}
                onClick={() => void handleResendCode()}
              >
                {resendLabel}
              </Button>
            </div>
            <div className="pt-1 text-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={submitting || resending}
                onClick={handleTryDifferentEmail}
              >
                Try a different email
              </Button>
            </div>
          </form>
        </>
      ) : null}

      {step === 3 ? (
        <div className="mt-5 space-y-4">
          <Alert tone="success" title="Password updated." />
          <Link
            href="/login"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-700 px-6 text-sm font-medium text-paper transition-colors duration-150 hover:bg-brand-800"
          >
            Log in with your new password
            <IconArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      ) : null}

      {step !== 3 ? (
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
      ) : null}
    </div>
  );
}
