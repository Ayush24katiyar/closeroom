"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { login } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/http";

export function LoginForm() {
  const router = useRouter();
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
      await login({ email, password });
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl">
          Welcome back
        </h1>
        <p className="text-sm leading-relaxed text-ink-500">
          Log in to see what is blocking your closes.
        </p>
      </div>

      {error ? (
        <Alert tone="danger" title="Could not log you in" className="mt-5">
          {error}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <Field label="Email" required>
          <Input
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

        <Field label="Password" required>
          <Input
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={submitting}
          />
        </Field>

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {submitting ? "Logging in…" : "Log in"}
        </Button>
      </form>

      <div className="mt-6 space-y-3 border-t border-ink-100 pt-5 text-sm">
        <p className="text-ink-500">
          New to CloseRoom?{" "}
          <Link
            href="/register"
            className="font-medium text-brand-700 underline-offset-4 hover:text-brand-800 hover:underline"
          >
            Create your firm account
          </Link>
        </p>
        <p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md py-0.5 font-medium text-ink-500 hover:text-ink-900"
          >
            <span aria-hidden="true">←</span>
            Back to home
          </Link>
        </p>
      </div>
    </Card>
  );
}
