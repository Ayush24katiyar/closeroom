"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage as toErrorMessage } from "@/lib/api/http";

export interface ClientFormValues {
  name: string;
  contact_name: string | null;
  contact_email: string | null;
  notes: string | null;
}

export interface ClientFormProps {
  initialValues?: Partial<ClientFormValues>;
  submitLabel?: string;
  onSubmit: (values: ClientFormValues) => Promise<void>;
  onCancel?: () => void;
  errorMessage?: string | null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FieldErrors {
  name?: string;
  contact_email?: string;
}

export function ClientForm({
  initialValues,
  submitLabel = "Save client",
  onSubmit,
  onCancel,
  errorMessage,
}: ClientFormProps) {
  const [name, setName] = useState(initialValues?.name ?? "");
  const [contactName, setContactName] = useState(
    initialValues?.contact_name ?? "",
  );
  const [contactEmail, setContactEmail] = useState(
    initialValues?.contact_email ?? "",
  );
  const [notes, setNotes] = useState(initialValues?.notes ?? "");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedEmail = contactEmail.trim();
    const nextErrors: FieldErrors = {};
    if (!trimmedName) {
      nextErrors.name = "Client name is required.";
    }
    if (trimmedEmail && !EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.contact_email = "Enter a valid email address.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const trimmedContactName = contactName.trim();
      const trimmedNotes = notes.trim();
      await onSubmit({
        name: trimmedName,
        contact_name: trimmedContactName || null,
        contact_email: trimmedEmail || null,
        notes: trimmedNotes || null,
      });
    } catch (error) {
      setSubmitError(toErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  const shownError = errorMessage ?? submitError;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {shownError ? (
        <Alert tone="danger" title="Could not save client">
          {shownError}
        </Alert>
      ) : null}

      <Field label="Client name" required error={fieldErrors.name}>
        <Input
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Acme Books LLC"
          autoComplete="organization"
          disabled={submitting}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Contact name">
          <Input
            name="contact_name"
            value={contactName}
            onChange={(event) => setContactName(event.target.value)}
            placeholder="Dana Whitfield"
            autoComplete="name"
            disabled={submitting}
          />
        </Field>
        <Field label="Contact email" error={fieldErrors.contact_email}>
          <Input
            name="contact_email"
            type="email"
            value={contactEmail}
            onChange={(event) => setContactEmail(event.target.value)}
            placeholder="dana@example.com"
            autoComplete="email"
            disabled={submitting}
          />
        </Field>
      </div>

      <Field
        label="Notes"
        hint="Internal notes about this client — never shown to the client."
      >
        <Textarea
          name="notes"
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Prefers email; fiscal year ends in March."
          disabled={submitting}
        />
      </Field>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-ink-100 pt-4">
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </Button>
        ) : null}
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
