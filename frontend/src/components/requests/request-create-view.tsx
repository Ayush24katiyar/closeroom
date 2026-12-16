"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IconPlus, IconTrash } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { LoadingPanel } from "@/components/ui/loading-panel";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
import { ApiError, errorMessage } from "@/lib/api/http";
import { listClients } from "@/lib/api/clients";
import { createRequest } from "@/lib/api/requests";
import type { CreateRequestInput } from "@/lib/api/requests";
import { listTemplates } from "@/lib/api/templates";
import type { Client, Template } from "@/lib/api/types";
import { cn } from "@/lib/utils";

type ChecklistMode = "template" | "custom";

interface CustomItemRow {
  key: string;
  label: string;
  description: string;
  required: boolean;
}

interface FieldErrors {
  client?: string;
  title?: string;
  template?: string;
  items?: string;
}

export function RequestCreateView() {
  const router = useRouter();

  const [clients, setClients] = useState<Client[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [clientId, setClientId] = useState("");
  const [mode, setMode] = useState<ChecklistMode>("template");
  const [templateId, setTemplateId] = useState("");
  const [title, setTitle] = useState("");
  const [periodLabel, setPeriodLabel] = useState("");
  const [dueDate, setDueDate] = useState("");
  const nextKey = useRef(1);
  const [customItems, setCustomItems] = useState<CustomItemRow[]>([
    { key: "item-0", label: "", description: "", required: true },
  ]);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const [clientsResult, templatesResult] = await Promise.all([
          listClients({ status: "active", limit: 200 }),
          listTemplates({ include_archived: false, limit: 200 }),
        ]);
        if (!active) return;
        setClients(clientsResult.items);
        setTemplates(templatesResult.items);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setLoadError(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [reloadKey, router]);

  function clearFieldError(key: keyof FieldErrors) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function updateRow(key: string, patch: Partial<CustomItemRow>) {
    setCustomItems((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
    if (patch.label !== undefined) clearFieldError("items");
  }

  function addRow() {
    setCustomItems((rows) => [
      ...rows,
      {
        key: `item-${nextKey.current++}`,
        label: "",
        description: "",
        required: true,
      },
    ]);
  }

  function removeRow(key: string) {
    setCustomItems((rows) =>
      rows.length <= 1 ? rows : rows.filter((row) => row.key !== key),
    );
  }

  function validate(): boolean {
    const next: FieldErrors = {};
    if (!clientId) next.client = "Choose a client.";
    if (!title.trim()) next.title = "Enter a request title.";
    if (mode === "template" && !templateId) {
      next.template = "Choose a checklist template.";
    }
    if (mode === "custom") {
      if (customItems.length === 0) {
        next.items = "Add at least one checklist item.";
      } else if (customItems.some((row) => !row.label.trim())) {
        next.items = "Every checklist item needs a label.";
      }
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const input: CreateRequestInput = {
        client_id: clientId,
        title: title.trim(),
        period_label: periodLabel.trim() ? periodLabel.trim() : null,
        due_date: dueDate ? dueDate : null,
      };
      if (mode === "template") {
        input.template_id = templateId;
      } else {
        input.items = customItems.map((row) => ({
          label: row.label.trim(),
          description: row.description.trim()
            ? row.description.trim()
            : null,
          required: row.required,
        }));
      }
      const created = await createRequest(input);
      router.push(`/requests/${created.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setSubmitError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const selectedTemplate =
    templates.find((template) => template.id === templateId) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        backHref="/requests"
        backLabel="Back to requests"
        title="New request"
        description="Pick a client, build the checklist and set a due date. The request starts as a draft until you send the magic link."
      />

      {loading ? (
        <LoadingPanel label="Loading clients and templates" />
      ) : loadError ? (
        <Alert tone="danger" title="Couldn't load clients and templates">
          <div className="space-y-3">
            <p>{loadError}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <form
          onSubmit={(event) => void handleSubmit(event)}
          noValidate
          className="space-y-6 rounded-lg border border-ink-200 bg-surface p-4 sm:p-6"
        >
          <section className="space-y-4">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-ink-950">
                Request details
              </h2>
              <p className="text-[13px] text-ink-600">
                Who the request is for and when it is due.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field
                label="Client"
                required
                error={fieldErrors.client}
                hint={
                  clients.length === 0 ? (
                    <>
                      No active clients yet.{" "}
                      <Link
                        href="/clients"
                        className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
                      >
                        Add a client
                      </Link>{" "}
                      to get started.
                    </>
                  ) : undefined
                }
              >
                <Select
                  value={clientId}
                  onChange={(event) => {
                    setClientId(event.target.value);
                    clearFieldError("client");
                  }}
                  disabled={clients.length === 0 || submitting}
                >
                  <option value="">
                    {clients.length === 0
                      ? "No active clients"
                      : "Select a client"}
                  </option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Title" required error={fieldErrors.title}>
                <Input
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    clearFieldError("title");
                  }}
                  placeholder="e.g. November 2026 bookkeeping"
                  maxLength={200}
                  disabled={submitting}
                  autoComplete="off"
                />
              </Field>

              <Field
                label="Period label"
                hint="Optional. Shown on the request and in emails."
              >
                <Input
                  value={periodLabel}
                  onChange={(event) => setPeriodLabel(event.target.value)}
                  placeholder="e.g. Nov 2026"
                  maxLength={100}
                  disabled={submitting}
                  autoComplete="off"
                />
              </Field>

              <Field
                label="Due date"
                hint="Optional. Reminders are scheduled from this date."
              >
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  disabled={submitting}
                />
              </Field>
            </div>
          </section>

          <section className="space-y-4 border-t border-ink-200 pt-5">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-ink-950">Checklist</h2>
              <p className="text-[13px] text-ink-600">
                Use a saved template or write the items for this request.
              </p>
            </div>

            <div className="space-y-5">
              <div
                className="inline-flex w-full max-w-md rounded-md border border-ink-200 bg-ink-50/60 p-0.5"
                role="group"
                aria-label="Checklist source"
              >
                <button
                  type="button"
                  aria-pressed={mode === "template"}
                  onClick={() => {
                    setMode("template");
                    clearFieldError("items");
                    clearFieldError("template");
                  }}
                  disabled={submitting}
                  className={cn(
                    "flex-1 rounded-[5px] border px-3 py-1.5 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                    mode === "template"
                      ? "border-ink-200 bg-surface text-ink-950"
                      : "border-transparent text-ink-600 hover:text-ink-900",
                  )}
                >
                  Use a checklist template
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "custom"}
                  onClick={() => {
                    setMode("custom");
                    clearFieldError("template");
                    clearFieldError("items");
                  }}
                  disabled={submitting}
                  className={cn(
                    "flex-1 rounded-[5px] border px-3 py-1.5 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                    mode === "custom"
                      ? "border-ink-200 bg-surface text-ink-950"
                      : "border-transparent text-ink-600 hover:text-ink-900",
                  )}
                >
                  Write custom checklist
                </button>
              </div>

              {mode === "template" ? (
                templates.length === 0 ? (
                  <Alert tone="info" title="No templates yet">
                    <p>
                      Create a checklist template first, or switch to a custom
                      checklist.{" "}
                      <Link
                        href="/templates/new"
                        className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
                      >
                        Create a template
                      </Link>
                    </p>
                  </Alert>
                ) : (
                  <div className="space-y-4">
                    <Field
                      label="Checklist template"
                      required
                      error={fieldErrors.template}
                      className="max-w-xl"
                    >
                      <Select
                        value={templateId}
                        onChange={(event) => {
                          setTemplateId(event.target.value);
                          clearFieldError("template");
                        }}
                        disabled={submitting}
                      >
                        <option value="">Select a template</option>
                        {templates.map((template) => (
                          <option key={template.id} value={template.id}>
                            {template.name} ({template.items.length}{" "}
                            {template.items.length === 1 ? "item" : "items"})
                          </option>
                        ))}
                      </Select>
                    </Field>

                    {selectedTemplate &&
                    selectedTemplate.items.length > 0 ? (
                      <div className="max-w-xl space-y-2">
                        <p className="text-[13px] text-ink-600">
                          {selectedTemplate.items.length}{" "}
                          {selectedTemplate.items.length === 1
                            ? "item"
                            : "items"}{" "}
                          in this template
                        </p>
                        <ul className="divide-y divide-ink-100 border-y border-ink-100">
                          {selectedTemplate.items.map((item, index) => (
                            <li
                              key={item.id}
                              className="flex items-baseline gap-3 py-2"
                            >
                              <span
                                aria-hidden="true"
                                className="w-4 shrink-0 text-right font-mono text-xs tabular-nums text-ink-500"
                              >
                                {index + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-[13px] font-medium text-ink-900">
                                  {item.label}
                                </p>
                                {item.description ? (
                                  <p className="text-xs text-ink-600">
                                    {item.description}
                                  </p>
                                ) : null}
                              </div>
                              {!item.required ? (
                                <span className="shrink-0 text-xs text-ink-500">
                                  Optional
                                </span>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-medium text-ink-800">
                        Checklist items
                      </h3>
                      <p className="text-xs text-ink-500">
                        Items appear in this order on the client&apos;s upload
                        page.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addRow}
                      disabled={submitting}
                    >
                      <IconPlus className="h-4 w-4" />
                      Add item
                    </Button>
                  </div>

                  {fieldErrors.items ? (
                    <p
                      role="alert"
                      className="text-xs font-medium text-danger"
                    >
                      {fieldErrors.items}
                    </p>
                  ) : null}

                  <ul className="divide-y divide-ink-100 border-y border-ink-100">
                    {customItems.map((row, index) => (
                      <li key={row.key} className="py-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                          <span
                            aria-hidden="true"
                            className="hidden w-5 shrink-0 pt-7 text-right font-mono text-xs tabular-nums text-ink-500 sm:block"
                          >
                            {index + 1}
                          </span>
                          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                            <Field label="Item label" required>
                              <Input
                                value={row.label}
                                onChange={(event) =>
                                  updateRow(row.key, {
                                    label: event.target.value,
                                  })
                                }
                                placeholder="e.g. Bank statements"
                                maxLength={200}
                                disabled={submitting}
                                invalid={
                                  Boolean(fieldErrors.items) &&
                                  !row.label.trim()
                                }
                                autoComplete="off"
                              />
                            </Field>
                            <Field label="Description" hint="Optional.">
                              <Input
                                value={row.description}
                                onChange={(event) =>
                                  updateRow(row.key, {
                                    description: event.target.value,
                                  })
                                }
                                placeholder="e.g. All pages, PDF"
                                disabled={submitting}
                                autoComplete="off"
                              />
                            </Field>
                          </div>
                          <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end sm:justify-start sm:pt-7">
                            <label className="inline-flex items-center gap-2 text-[13px] text-ink-700">
                              <input
                                type="checkbox"
                                checked={row.required}
                                onChange={(event) =>
                                  updateRow(row.key, {
                                    required: event.target.checked,
                                  })
                                }
                                disabled={submitting}
                                className="h-4 w-4 rounded border-ink-300 accent-brand-600"
                              />
                              Required
                            </label>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeRow(row.key)}
                              disabled={
                                submitting || customItems.length <= 1
                              }
                              aria-label={`Remove item ${index + 1}`}
                              className="text-ink-600 hover:text-danger"
                            >
                              <IconTrash className="h-4 w-4" />
                              Remove
                            </Button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          {submitError ? (
            <Alert tone="danger" title="Couldn't create request">
              {submitError}
            </Alert>
          ) : null}

          <div className="flex flex-col-reverse gap-3 border-t border-ink-200 pt-5 sm:flex-row sm:items-center">
            <Button type="submit" loading={submitting} disabled={submitting}>
              {submitting ? "Creating…" : "Create request"}
            </Button>
            <Link
              href="/requests"
              className={buttonStyles({ variant: "ghost", size: "md" })}
            >
              Cancel
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
