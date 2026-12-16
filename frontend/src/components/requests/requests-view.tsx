"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { LoadingPanel } from "@/components/ui/loading-panel";
import { PageHeader } from "@/components/ui/page-header";
import { ProgressBar } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { StatusLabel } from "@/components/ui/status";
import {
  Table,
  TableContainer,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui/table";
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

/** Whole days until due (negative when past due), based on the current UTC calendar date. */
function daysUntil(dueDate: string | null): number | null {
  if (!dueDate) return null;
  const today = new Date().toISOString().slice(0, 10);
  const dueMs = Date.parse(`${dueDate}T00:00:00Z`);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(dueMs)) return null;
  return Math.round((dueMs - todayMs) / 86400000);
}

function RequestRow({ request }: { request: DocumentRequest }) {
  const { approved, total } = request.progress;
  const pct = total > 0 ? Math.round((approved / total) * 100) : 0;
  const open = isOpenStatus(request.status);
  const overdue = open ? daysOverdue(request.due_date) : 0;
  const dueIn = open ? daysUntil(request.due_date) : null;
  const dueSoon = dueIn !== null && dueIn >= 0 && dueIn <= 2;

  return (
    <TR>
      <TD>
        <div className="min-w-0 space-y-0.5">
          <Link
            href={`/requests/${request.id}`}
            className="font-semibold text-ink-950 transition-colors hover:text-brand-700 hover:underline"
          >
            {request.title}
          </Link>
          <p className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-ink-600">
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
            <span>
              Created{" "}
              <span className="font-mono">
                {formatDate(request.created_at)}
              </span>
            </span>
          </p>
        </div>
      </TD>
      <TD className="whitespace-nowrap">
        <RequestStatusBadge status={request.status} />
      </TD>
      <TD className="whitespace-nowrap">
        {request.due_date ? (
          <div className="space-y-0.5">
            <p className="font-mono text-[13px] tabular-nums text-ink-800">
              {formatDate(request.due_date)}
            </p>
            {overdue > 0 ? (
              <StatusLabel tone="danger">Overdue by {overdue}d</StatusLabel>
            ) : dueSoon && dueIn !== null ? (
              <StatusLabel tone="warning">
                {dueIn === 0 ? "Due today" : `Due in ${dueIn}d`}
              </StatusLabel>
            ) : null}
          </div>
        ) : (
          <span className="text-[13px] text-ink-500">No due date</span>
        )}
      </TD>
      <TD className="hidden md:table-cell">
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] tabular-nums text-ink-700">
            {approved} of {total} approved
          </span>
          <div className="w-28">
            <ProgressBar
              value={pct}
              label={`${approved} of ${total} items approved`}
              tone={total > 0 && approved === total ? "success" : "brand"}
              size="sm"
            />
          </div>
        </div>
      </TD>
      <TD className="w-px text-right whitespace-nowrap">
        <Link
          href={`/requests/${request.id}`}
          className={buttonStyles({ variant: "outline", size: "sm" })}
          aria-label={`View request ${request.title}`}
        >
          View
        </Link>
      </TD>
    </TR>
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
      <PageHeader
        title="Requests"
        description="Collect documents from clients, send magic links and track every checklist item through to close."
        actions={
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
        }
      />

      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 border-b border-ink-200 pb-4">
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
        <div className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-2 pb-0.5">
          {clientId ? (
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-600">
              <span>
                Filtered by client
                {clientName ? (
                  <>
                    :{" "}
                    <span className="font-medium text-ink-900">
                      {clientName}
                    </span>
                  </>
                ) : null}
              </span>
              <Link
                href="/requests"
                className="font-medium text-brand-700 underline underline-offset-2 transition-colors hover:text-brand-900"
              >
                Clear
              </Link>
            </div>
          ) : null}
          {!loading && !error && requests.length > 0 ? (
            <p className="ml-auto text-[13px] tabular-nums text-ink-500">
              Showing {requests.length} of {data?.total ?? requests.length}{" "}
              {data?.total === 1 ? "request" : "requests"}.
            </p>
          ) : null}
        </div>
      </div>

      {loading ? (
        <LoadingPanel label="Loading requests…" />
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
        <div className="rounded-lg border border-ink-200 bg-surface">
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
        </div>
      ) : (
        <TableContainer>
          <Table>
            <THead>
              <TR>
                <TH>Request</TH>
                <TH>Status</TH>
                <TH>Due</TH>
                <TH className="hidden md:table-cell">Progress</TH>
                <TH className="w-px text-right">
                  <span className="sr-only">Actions</span>
                </TH>
              </TR>
            </THead>
            <TBody>
              {requests.map((request) => (
                <RequestRow key={request.id} request={request} />
              ))}
            </TBody>
          </Table>
        </TableContainer>
      )}
    </div>
  );
}
