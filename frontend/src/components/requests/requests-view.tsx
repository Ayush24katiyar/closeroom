"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { IconPlus, IconRequests } from "@/components/ui/icons";
import { RequestStatusBadge } from "@/components/requests/request-status-badge";
import { getClient } from "@/lib/api/clients";
import { ApiError, errorMessage } from "@/lib/api/http";
import { listRequests } from "@/lib/api/requests";
import type {
  DocumentRequest,
  RequestList,
  RequestStatus,
} from "@/lib/api/types";
import { formatDate } from "@/lib/utils";

const STATUS_OPTIONS: Array<{ value: RequestStatus; label: string }> = [
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "in_progress", label: "In progress" },
  { value: "complete", label: "Complete" },
  { value: "cancelled", label: "Cancelled" },
];

function isRequestStatus(value: string | null): value is RequestStatus {
  return (
    value !== null && STATUS_OPTIONS.some((option) => option.value === value)
  );
}

function isOpenStatus(status: RequestStatus): boolean {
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

function RequestRow({ request }: { request: DocumentRequest }) {
  const { approved, total } = request.progress;
  const pct = total > 0 ? Math.round((approved / total) * 100) : 0;
  const overdue = isOpenStatus(request.status)
    ? daysOverdue(request.due_date)
    : 0;

  return (
    <li>
      <Card className="transition-colors hover:border-ink-200">
        <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/requests/${request.id}`}
                className="text-base font-semibold text-ink-950 hover:text-brand-700 hover:underline"
              >
                {request.title}
              </Link>
              <RequestStatusBadge status={request.status} />
            </div>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-600">
              <span className="font-medium text-ink-700">
                {request.client_name}
              </span>
              {request.period_label ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{request.period_label}</span>
                </>
              ) : null}
              <span aria-hidden="true">·</span>
              <span>Created {formatDate(request.created_at)}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 lg:shrink-0">
            <div className="space-y-1">
              <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">
                Due
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm text-ink-800">
                  {request.due_date
                    ? formatDate(request.due_date)
                    : "No due date"}
                </span>
                {overdue > 0 ? (
                  <Badge tone="danger">
                    {overdue} {overdue === 1 ? "day" : "days"} overdue
                  </Badge>
                ) : null}
              </div>
            </div>

            <div className="min-w-32 space-y-1">
              <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">
                Progress
              </p>
              <div className="flex items-center gap-2">
                <span className="text-sm text-ink-800">
                  {approved}/{total} approved
                </span>
                <span
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                  aria-label={`${approved} of ${total} items approved`}
                  className="block h-1.5 w-16 overflow-hidden rounded-full bg-ink-100"
                >
                  <span
                    className="block h-full rounded-full bg-brand-600"
                    style={{ width: `${pct}%` }}
                  />
                </span>
              </div>
            </div>

            <Link
              href={`/requests/${request.id}`}
              className={buttonStyles({ variant: "outline", size: "sm" })}
              aria-label={`View request ${request.title}`}
            >
              View
            </Link>
          </div>
        </div>
      </Card>
    </li>
  );
}

export function RequestsView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const clientId = searchParams.get("client_id") ?? undefined;
  const rawStatus = searchParams.get("status");
  const statusFilter: RequestStatus | undefined = isRequestStatus(rawStatus)
    ? rawStatus
    : undefined;

  const [data, setData] = useState<RequestList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [clientNameState, setClientNameState] = useState<{
    id: string;
    name: string;
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const result = await listRequests({
          client_id: clientId,
          status: statusFilter,
        });
        if (active) setData(result);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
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
  }, [clientId, statusFilter, reloadKey, router]);

  useEffect(() => {
    let active = true;
    if (!clientId) return;
    getClient(clientId)
      .then((client) => {
        if (active) setClientNameState({ id: clientId, name: client.name });
      })
      .catch(() => {
        // Ignore lookup failures; the filter chip still works without a name.
      });
    return () => {
      active = false;
    };
  }, [clientId]);

  function updateStatusFilter(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set("status", value);
    } else {
      params.delete("status");
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }

  const filtersActive = Boolean(clientId || statusFilter);
  const clientName =
    clientNameState && clientNameState.id === clientId
      ? clientNameState.name
      : null;
  const requests = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl">
            Requests
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-500">
            Collect documents from clients, send magic links and track every
            checklist item through to close.
          </p>
        </div>
        <Link
          href="/requests/new"
          className={buttonStyles({
            variant: "primary",
            size: "md",
            className: "w-full sm:w-auto",
          })}
        >
          <IconPlus className="h-4 w-4" />
          New request
        </Link>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-ink-100 bg-surface p-4 shadow-card sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:w-60">
          <Field
            label="Status"
            id="requests-status-filter"
            hint="Filter requests by their current status."
          >
            <Select
              id="requests-status-filter"
              value={statusFilter ?? ""}
              onChange={(event) => updateStatusFilter(event.target.value)}
            >
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {clientId ? (
          <div className="flex flex-wrap items-center gap-2 pb-1">
            <span className="inline-flex flex-wrap items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-sm text-brand-800">
              <span className="font-medium">
                Filtered by client{clientName ? `: ${clientName}` : ""}
              </span>
              <Link
                href="/requests"
                className="text-xs font-semibold underline underline-offset-2 hover:text-brand-900"
              >
                Clear
              </Link>
            </span>
          </div>
        ) : null}
      </div>

      {loading ? (
        <Card>
          <div className="flex items-center justify-center gap-3 px-6 py-16 text-ink-500">
            <Spinner size="md" label="Loading requests" />
          </div>
        </Card>
      ) : error ? (
        <Alert tone="danger" title="Couldn't load requests">
          <div className="space-y-3">
            <p>{error}</p>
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
      ) : requests.length === 0 ? (
        <Card>
          <EmptyState
            icon={<IconRequests />}
            title={
              filtersActive
                ? "No requests match these filters"
                : "No requests yet"
            }
            description={
              filtersActive
                ? "Try a different status or clear the client filter to see all requests."
                : "Create your first document request, pick a checklist template or write custom items, and send your client a magic link."
            }
            action={
              filtersActive ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Link
                    href="/requests"
                    className={buttonStyles({
                      variant: "outline",
                      size: "md",
                    })}
                  >
                    Clear filters
                  </Link>
                  <Link
                    href="/requests/new"
                    className={buttonStyles({
                      variant: "primary",
                      size: "md",
                    })}
                  >
                    New request
                  </Link>
                </div>
              ) : (
                <Link
                  href="/requests/new"
                  className={buttonStyles({
                    variant: "primary",
                    size: "md",
                  })}
                >
                  <IconPlus className="h-4 w-4" />
                  New request
                </Link>
              )
            }
          />
        </Card>
      ) : (
        <>
          <p className="text-sm text-ink-500">
            Showing {requests.length} of {data?.total ?? requests.length}{" "}
            {data?.total === 1 ? "request" : "requests"}.
          </p>
          <ul className="space-y-3">
            {requests.map((request) => (
              <RequestRow key={request.id} request={request} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
