"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { DescriptionList } from "@/components/ui/description-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { IconRequests } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { LoadingPanel } from "@/components/ui/loading-panel";
import { PageHeader } from "@/components/ui/page-header";
import { ProgressBar } from "@/components/ui/progress";
import { StatusLabel } from "@/components/ui/status";
import { MagicLinkPanel } from "@/components/requests/magic-link-panel";
import { RequestItemsList } from "@/components/requests/request-items-list";
import { RequestReminders } from "@/components/requests/request-reminders";
import { RequestStatusBadge } from "@/components/requests/request-status-badge";
import { ApiError, errorMessage } from "@/lib/api/http";
import {
  deleteRequest,
  getRequest,
  listRequestReminders,
  sendRequest,
  sendRequestReminder,
  updateRequest,
} from "@/lib/api/requests";
import type {
  DocumentRequest,
  Reminder,
  SendRequestResponse,
} from "@/lib/api/types";
import { formatDate, formatDateTime } from "@/lib/utils";

function isOpenStatus(status: string): boolean {
  return status === "sent" || status === "in_progress";
}

/** Whole days past due, based on the current UTC calendar date. */
function daysOverdue(dueDate: string | null): number {
  if (!dueDate) return 0;
  const today = new Date().toISOString().slice(0, 10);
  if (dueDate >= today) return 0;
  const dueMs = Date.parse(`${dueDate}T00:00:00Z`);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(dueMs)) return 0;
  return Math.max(0, Math.round((todayMs - dueMs) / 86400000));
}

/** Whole days until the due date, based on the current UTC calendar date. */
function daysUntilDue(dueDate: string | null): number | null {
  if (!dueDate) return null;
  const today = new Date().toISOString().slice(0, 10);
  if (dueDate < today) return null;
  const dueMs = Date.parse(`${dueDate}T00:00:00Z`);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(dueMs)) return null;
  return Math.max(0, Math.round((dueMs - todayMs) / 86400000));
}

interface EditValues {
  title: string;
  period_label: string | null;
  due_date: string | null;
}

interface RequestEditFormProps {
  initialTitle: string;
  initialPeriodLabel: string;
  initialDueDate: string;
  onSubmit: (values: EditValues) => Promise<void>;
  onCancel: () => void;
}

function RequestEditForm({
  initialTitle,
  initialPeriodLabel,
  initialDueDate,
  onSubmit,
  onCancel,
}: RequestEditFormProps) {
  const [title, setTitle] = useState(initialTitle);
  const [periodLabel, setPeriodLabel] = useState(initialPeriodLabel);
  const [dueDate, setDueDate] = useState(initialDueDate);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!title.trim()) {
      setTitleError("Enter a request title.");
      return;
    }
    setTitleError(null);
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        period_label: periodLabel.trim() ? periodLabel.trim() : null,
        due_date: dueDate ? dueDate : null,
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-lg border border-ink-200 bg-surface">
      <div className="border-b border-ink-100 px-4 py-4 sm:px-5">
        <h2 className="text-base font-semibold tracking-tight text-ink-950">
          Edit request details
        </h2>
        <p className="mt-1 text-sm text-ink-600">
          Change the title, period label or due date. Changing the due date
          reschedules pending reminders.
        </p>
      </div>
      <div className="px-4 py-4 sm:px-5">
        <form
          onSubmit={(event) => void handleSubmit(event)}
          noValidate
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="Title"
              required
              error={titleError}
              className="sm:col-span-2"
            >
              <Input
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  if (titleError) setTitleError(null);
                }}
                maxLength={200}
                disabled={saving}
                autoComplete="off"
              />
            </Field>
            <Field label="Period label" hint="Leave blank to clear.">
              <Input
                value={periodLabel}
                onChange={(event) => setPeriodLabel(event.target.value)}
                placeholder="e.g. Nov 2026"
                maxLength={100}
                disabled={saving}
                autoComplete="off"
              />
            </Field>
            <Field label="Due date" hint="Leave blank to clear.">
              <Input
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                disabled={saving}
              />
            </Field>
          </div>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" loading={saving} disabled={saving}>
              Save changes
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={saving}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}

export function RequestDetailView() {
  const params = useParams<{ id: string }>();
  return <RequestDetail key={params.id} id={params.id} />;
}

function RequestDetail({ id }: { id: string }) {
  const router = useRouter();
  const [request, setRequest] = useState<DocumentRequest | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [magicLink, setMagicLink] = useState<SendRequestResponse | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const fetchAll = useCallback(async () => {
    const [requestData, reminderData] = await Promise.all([
      getRequest(id),
      listRequestReminders(id).catch((err) => {
        if (err instanceof ApiError && err.status === 401) throw err;
        return [] as Reminder[];
      }),
    ]);
    return { requestData, reminderData };
  }, [id]);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      setNotFound(false);
      try {
        const { requestData, reminderData } = await fetchAll();
        if (!active) return;
        setRequest(requestData);
        setReminders(reminderData);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
          setRequest(null);
          return;
        }
        setError(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [fetchAll, reloadKey, router]);

  const refresh = useCallback(async () => {
    try {
      const { requestData, reminderData } = await fetchAll();
      setRequest(requestData);
      setReminders(reminderData);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      throw err;
    }
  }, [fetchAll, router]);

  function handleActionError(err: unknown) {
    if (err instanceof ApiError && err.status === 401) {
      router.replace("/login");
      return;
    }
    setActionError(errorMessage(err));
  }

  async function handleSend() {
    setActionError(null);
    setNotice(null);
    setBusy("send");
    try {
      const response = await sendRequest(id);
      setMagicLink(response);
      await refresh();
    } catch (err) {
      handleActionError(err);
    } finally {
      setBusy(null);
    }
  }

  async function handleReminder() {
    setActionError(null);
    setNotice(null);
    setBusy("reminder");
    try {
      const reminder = await sendRequestReminder(id);
      setNotice(`Reminder sent to ${reminder.recipient_email}.`);
      await refresh();
    } catch (err) {
      handleActionError(err);
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete() {
    if (
      !window.confirm(
        "Delete this draft request? This cannot be undone.",
      )
    ) {
      return;
    }
    setActionError(null);
    setNotice(null);
    setBusy("delete");
    try {
      await deleteRequest(id);
      router.push("/requests");
    } catch (err) {
      handleActionError(err);
      setBusy(null);
    }
  }

  async function handleEditSubmit(values: EditValues) {
    let updated: DocumentRequest;
    try {
      updated = await updateRequest(id, values);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
      }
      throw err;
    }
    setRequest(updated);
    setEditing(false);
    setActionError(null);
    setNotice("Request details updated.");
    try {
      await refresh();
    } catch (err) {
      handleActionError(err);
    }
  }

  function toggleEditing() {
    setEditing((open) => !open);
    setActionError(null);
    setNotice(null);
  }

  if (loading) {
    return <LoadingPanel label="Loading request…" />;
  }

  if (notFound) {
    return (
      <div className="rounded-lg border border-ink-200 bg-surface">
        <EmptyState
          icon={<IconRequests />}
          title="Request not found"
          description="This request doesn't exist or may have been deleted."
          action={
            <Link
              href="/requests"
              className={buttonStyles({ variant: "primary", size: "md" })}
            >
              Back to requests
            </Link>
          }
        />
      </div>
    );
  }

  if (error || !request) {
    return (
      <Alert tone="danger" title="Couldn't load request">
        <div className="space-y-3">
          <p>{error ?? "Something went wrong. Please try again."}</p>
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
    );
  }

  const isDraft = request.status === "draft";
  const isOpen = isOpenStatus(request.status);
  const isComplete = request.status === "complete";
  const isCancelled = request.status === "cancelled";
  const overdue = isOpen ? daysOverdue(request.due_date) : 0;
  const daysLeft = isOpen ? daysUntilDue(request.due_date) : null;
  const pct =
    request.progress.total > 0
      ? Math.round((request.progress.approved / request.progress.total) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        backHref="/requests"
        backLabel="Back to requests"
        title={request.title}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              For{" "}
              <Link
                href={`/clients/${request.client_id}`}
                className="font-medium text-brand-700 hover:text-brand-800 hover:underline"
              >
                {request.client_name}
              </Link>
            </span>
            <span aria-hidden="true" className="text-ink-300">
              ·
            </span>
            <RequestStatusBadge status={request.status} />
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isDraft ? (
              <>
                <Button
                  type="button"
                  onClick={() => void handleSend()}
                  loading={busy === "send"}
                  disabled={busy !== null}
                >
                  Send magic link
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={toggleEditing}
                  disabled={busy !== null}
                >
                  {editing ? "Close editor" : "Edit details"}
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => void handleDelete()}
                  loading={busy === "delete"}
                  disabled={busy !== null}
                >
                  Delete draft
                </Button>
              </>
            ) : isOpen ? (
              <>
                <Button
                  type="button"
                  onClick={() => void handleSend()}
                  loading={busy === "send"}
                  disabled={busy !== null}
                >
                  Re-send magic link
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleReminder()}
                  loading={busy === "reminder"}
                  disabled={busy !== null}
                >
                  Send reminder
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={toggleEditing}
                  disabled={busy !== null}
                >
                  {editing ? "Close editor" : "Edit details"}
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      {magicLink ? (
        <MagicLinkPanel
          url={magicLink.upload_url}
          expiresAt={magicLink.expires_at}
          onDismiss={() => setMagicLink(null)}
        />
      ) : null}

      {notice ? <Alert tone="success">{notice}</Alert> : null}

      {actionError ? (
        <Alert tone="danger" title="Something went wrong">
          {actionError}
        </Alert>
      ) : null}

      {isComplete ? (
        <Alert tone="success" title="Request complete">
          Every checklist item has been approved. No further reminders will be
          sent.
        </Alert>
      ) : null}

      {isCancelled ? (
        <Alert tone="warning" title="Request cancelled">
          This request is cancelled and can no longer be sent or reminded.
        </Alert>
      ) : null}

      {editing && !isComplete && !isCancelled ? (
        <RequestEditForm
          key={`${request.id}-${request.updated_at}`}
          initialTitle={request.title}
          initialPeriodLabel={request.period_label ?? ""}
          initialDueDate={request.due_date ?? ""}
          onSubmit={handleEditSubmit}
          onCancel={() => setEditing(false)}
        />
      ) : null}

      <section className="rounded-lg border border-ink-200 bg-surface p-4 sm:p-5">
        <DescriptionList
          columns={4}
          items={[
            { label: "Client", value: request.client_name },
            { label: "Period", value: request.period_label ?? "—" },
            {
              label: "Due date",
              value: (
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono tabular-nums">
                    {request.due_date
                      ? formatDate(request.due_date)
                      : "Not set"}
                  </span>
                  {overdue > 0 ? (
                    <StatusLabel tone="danger">
                      Overdue by {overdue}d
                    </StatusLabel>
                  ) : daysLeft !== null ? (
                    <StatusLabel tone="neutral">
                      {daysLeft === 0 ? "Due today" : `Due in ${daysLeft}d`}
                    </StatusLabel>
                  ) : null}
                </span>
              ),
            },
            {
              label: "Progress",
              value: (
                <span className="flex flex-col gap-1.5">
                  <span className="tabular-nums">
                    {request.progress.approved} of {request.progress.total}{" "}
                    items approved
                  </span>
                  <ProgressBar
                    value={pct}
                    label={`Request progress: ${request.progress.approved} of ${request.progress.total} items approved`}
                    size="sm"
                  />
                </span>
              ),
            },
            {
              label: "Created",
              value: formatDateTime(request.created_at),
              mono: true,
            },
            {
              label: "Sent",
              value: formatDateTime(request.sent_at),
              mono: true,
            },
            {
              label: "Completed",
              value: formatDateTime(request.completed_at),
              mono: true,
            },
            {
              label: "Last updated",
              value: formatDateTime(request.updated_at),
              mono: true,
            },
          ]}
        />
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-ink-950">
              Checklist
            </h2>
            <p className="mt-1 text-sm text-ink-600">
              {request.progress.approved} of {request.progress.total} items
              approved
              {request.progress.uploaded > 0
                ? ` · ${request.progress.uploaded} awaiting review`
                : ""}
              {request.progress.changes_requested > 0
                ? ` · ${request.progress.changes_requested} changes requested`
                : ""}
              .
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5 sm:pb-0.5">
            <div className="w-28 sm:w-36">
              <ProgressBar
                value={pct}
                label={`${request.progress.approved} of ${request.progress.total} items approved`}
                size="sm"
              />
            </div>
            <span className="w-9 text-right font-mono text-xs tabular-nums text-ink-600">
              {pct}%
            </span>
          </div>
        </div>
        <RequestItemsList
          requestId={request.id}
          items={request.items}
          requestStatus={request.status}
          onChanged={refresh}
        />
      </section>

      <RequestReminders reminders={reminders} />
    </div>
  );
}
