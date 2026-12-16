"use client";

import { useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IconPlus, IconTrash } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage as toErrorMessage } from "@/lib/api/http";
import type { TemplateItemInput } from "@/lib/api/types";

export interface TemplateFormValues {
  name: string;
  description: string | null;
  items: TemplateItemInput[];
}

export interface TemplateFormProps {
  initialValues?: {
    name?: string;
    description?: string | null;
    items?: TemplateItemInput[];
  };
  submitLabel?: string;
  onSubmit: (values: TemplateFormValues) => Promise<void>;
  onCancel?: () => void;
  errorMessage?: string | null;
}

interface ItemRow {
  key: string;
  label: string;
  description: string;
  required: boolean;
}

function toRows(items?: TemplateItemInput[]): ItemRow[] {
  if (!items || items.length === 0) {
    return [{ key: "row-0", label: "", description: "", required: true }];
  }
  return items.map((item, index) => ({
    key: `row-${index}`,
    label: item.label,
    description: item.description ?? "",
    required: item.required ?? true,
  }));
}

export function TemplateForm({
  initialValues,
  submitLabel = "Save template",
  onSubmit,
  onCancel,
  errorMessage,
}: TemplateFormProps) {
  const idPrefix = useId();
  const [name, setName] = useState(initialValues?.name ?? "");
  const [description, setDescription] = useState(
    initialValues?.description ?? "",
  );
  const [rows, setRows] = useState<ItemRow[]>(() =>
    toRows(initialValues?.items),
  );
  const nextKey = useRef(rows.length);
  const [nameError, setNameError] = useState<string | null>(null);
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function addItem() {
    const key = `row-${nextKey.current}`;
    nextKey.current += 1;
    setRows((current) => [
      ...current,
      { key, label: "", description: "", required: true },
    ]);
  }

  function updateRow(key: string, patch: Partial<Omit<ItemRow, "key">>) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
    if (patch.label !== undefined) {
      setItemErrors((current) => {
        if (!current[key]) return current;
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  }

  function moveRow(index: number, direction: -1 | 1) {
    const target = index + direction;
    setRows((current) => {
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const moved = next[index];
      next[index] = next[target];
      next[target] = moved;
      return next;
    });
  }

  function removeRow(key: string) {
    setRows((current) =>
      current.length <= 1
        ? current
        : current.filter((row) => row.key !== key),
    );
    setItemErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    const nextItemErrors: Record<string, string> = {};
    for (const row of rows) {
      if (!row.label.trim()) {
        nextItemErrors[row.key] = "Item label is required.";
      }
    }

    const nextNameError = trimmedName ? null : "Template name is required.";
    setNameError(nextNameError);
    setItemErrors(nextItemErrors);

    if (nextNameError) return;
    if (rows.length === 0) {
      setSubmitError("Add at least one checklist item.");
      return;
    }
    if (Object.keys(nextItemErrors).length > 0) return;

    const trimmedDescription = description.trim();
    const items: TemplateItemInput[] = rows.map((row) => {
      const trimmedRowDescription = row.description.trim();
      return {
        label: row.label.trim(),
        description: trimmedRowDescription || null,
        required: row.required,
      };
    });

    setSubmitting(true);
    setSubmitError(null);
    try {
      await onSubmit({
        name: trimmedName,
        description: trimmedDescription || null,
        items,
      });
    } catch (error) {
      setSubmitError(toErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  const shownError = errorMessage ?? submitError;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {shownError ? (
        <Alert tone="danger" title="Could not save template">
          {shownError}
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Template name" required error={nameError}>
          <Input
            name="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (nameError) setNameError(null);
            }}
            placeholder="Monthly bookkeeping"
            autoComplete="off"
            disabled={submitting}
          />
        </Field>
        <Field
          label="Description"
          hint="Optional summary shown in the template list."
        >
          <Textarea
            name="description"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What this checklist is for"
            disabled={submitting}
          />
        </Field>
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-base font-semibold tracking-tight text-ink-950">
              Checklist items
            </h3>
            <p className="text-sm leading-relaxed text-ink-600">
              The client sees these items in order. Each item needs a label.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-ink-500">
            {rows.length} {rows.length === 1 ? "item" : "items"}
          </span>
        </div>

        <div className="space-y-3">
          {rows.map((row, index) => (
            <div
              key={row.key}
              className="rounded-lg border border-ink-200 bg-surface p-4"
            >
              <div className="flex items-start gap-3">
                <span className="mt-1 w-6 shrink-0 font-mono text-xs tabular-nums text-ink-500">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2"
                      onClick={() => moveRow(index, -1)}
                      disabled={index === 0 || submitting}
                      aria-label={`Move item ${index + 1} up`}
                      title="Move up"
                    >
                      <span aria-hidden="true">↑</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2"
                      onClick={() => moveRow(index, 1)}
                      disabled={index === rows.length - 1 || submitting}
                      aria-label={`Move item ${index + 1} down`}
                      title="Move down"
                    >
                      <span aria-hidden="true">↓</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-danger hover:bg-danger-soft hover:text-danger"
                      onClick={() => removeRow(row.key)}
                      disabled={rows.length <= 1 || submitting}
                      aria-label={`Remove item ${index + 1}`}
                      title={
                        rows.length <= 1
                          ? "A template needs at least one item"
                          : "Remove item"
                      }
                    >
                      <IconTrash className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field
                      label="Label"
                      required
                      error={itemErrors[row.key] ?? null}
                    >
                      <Input
                        value={row.label}
                        onChange={(event) =>
                          updateRow(row.key, { label: event.target.value })
                        }
                        placeholder="e.g. Bank statements"
                        autoComplete="off"
                        disabled={submitting}
                      />
                    </Field>
                    <Field label="Description">
                      <Input
                        value={row.description}
                        onChange={(event) =>
                          updateRow(row.key, {
                            description: event.target.value,
                          })
                        }
                        placeholder="Optional instructions for the client"
                        autoComplete="off"
                        disabled={submitting}
                      />
                    </Field>
                  </div>

                  <label
                    htmlFor={`${idPrefix}-${row.key}-required`}
                    className="inline-flex w-fit items-center gap-2 text-sm font-medium text-ink-800"
                  >
                    <input
                      id={`${idPrefix}-${row.key}-required`}
                      type="checkbox"
                      checked={row.required}
                      onChange={(event) =>
                        updateRow(row.key, { required: event.target.checked })
                      }
                      disabled={submitting}
                      className="h-4 w-4 rounded border-ink-300 accent-brand-600"
                    />
                    Required document
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addItem}
            disabled={submitting}
          >
            <IconPlus className="h-4 w-4" />
            Add item
          </Button>
        </div>
      </div>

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
