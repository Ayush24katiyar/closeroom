"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconAudit } from "@/components/ui/icons";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableContainer,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui/table";
import { auditActionLabel } from "@/lib/audit/action-labels";
import { listAuditLogs } from "@/lib/api/audit";
import { ApiError, errorMessage } from "@/lib/api/http";
import type { AuditActorType, AuditList } from "@/lib/api/types";
import { formatDateTime, relativeTime, titleCaseStatus } from "@/lib/utils";

const PAGE_SIZE = 50;

const ENTITY_TYPES = [
  { value: "client", label: "Client" },
  { value: "checklist_template", label: "Checklist template" },
  { value: "document_request", label: "Document request" },
  { value: "request_item", label: "Request item" },
  { value: "upload", label: "Upload" },
  { value: "user", label: "User" },
] as const;

const ACTOR_TONE: Record<AuditActorType, "brand" | "info" | "neutral"> = {
  user: "brand",
  client: "info",
  system: "neutral",
};

function summarizeValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") {
    return value.length > 36 ? `${value.slice(0, 33)}…` : value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  const json = JSON.stringify(value);
  return json.length > 36 ? `${json.slice(0, 33)}…` : json;
}

function AuditDetails({
  details,
}: {
  details: Record<string, unknown> | null;
}) {
  const entries = details ? Object.entries(details) : [];
  if (entries.length === 0) {
    return <span className="text-ink-400">—</span>;
  }

  const visible = entries.slice(0, 2);
  const hiddenCount = entries.length - visible.length;

  return (
    <div className="min-w-[10rem] max-w-xs space-y-1.5 text-xs">
      <dl className="space-y-0.5">
        {visible.map(([key, value]) => {
          const text = summarizeValue(value);
          return (
            <div key={key} className="flex gap-1.5">
              <dt className="shrink-0 font-medium text-ink-500">{key}:</dt>
              <dd className="truncate text-ink-700" title={text}>
                {text}
              </dd>
            </div>
          );
        })}
      </dl>
      {hiddenCount > 0 ? (
        <p className="text-ink-500">+{hiddenCount} more</p>
      ) : null}
      <details>
        <summary className="cursor-pointer text-xs font-medium text-brand-700 underline-offset-4 hover:underline focus-visible:underline">
          View
        </summary>
        <pre className="mt-1.5 max-h-56 overflow-auto rounded-lg border border-ink-100 bg-ink-50 p-2 font-mono text-[11px] leading-relaxed break-words whitespace-pre-wrap text-ink-800">
          {JSON.stringify(details, null, 2)}
        </pre>
      </details>
    </div>
  );
}

export function AuditView() {
  const router = useRouter();
  const [data, setData] = useState<AuditList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entityType, setEntityType] = useState("");
  const [offset, setOffset] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const next = await listAuditLogs(
          {
            entity_type: entityType || undefined,
            limit: PAGE_SIZE,
            offset,
          },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setData(next);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setError(errorMessage(err));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void load();
    return () => controller.abort();
  }, [entityType, offset, reloadKey, router]);

  const total = data?.total ?? 0;
  const rangeStart = total === 0 ? 0 : offset + 1;
  const rangeEnd = Math.min(offset + PAGE_SIZE, total);
  const canGoPrev = offset > 0 && !loading;
  const canGoNext = offset + PAGE_SIZE < total && !loading;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl">
          Audit log
        </h1>
        <p className="text-sm text-ink-500">
          Every important action in your firm, newest first.
        </p>
      </header>

      <div className="flex flex-col gap-1.5 sm:w-64">
        <Label htmlFor="audit-entity-filter">Entity type</Label>
        <Select
          id="audit-entity-filter"
          value={entityType}
          onChange={(event) => {
            setEntityType(event.target.value);
            setOffset(0);
          }}
        >
          <option value="">All entities</option>
          {ENTITY_TYPES.map((entity) => (
            <option key={entity.value} value={entity.value}>
              {entity.label}
            </option>
          ))}
        </Select>
      </div>

      {error ? (
        <Alert tone="danger" title="Couldn't load the audit log">
          <div className="space-y-3">
            <p>{error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReloadKey((key) => key + 1)}
              loading={loading}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : null}

      {loading && !data ? (
        <div className="flex items-center justify-center rounded-2xl border border-ink-100 bg-surface py-16 shadow-card">
          <Spinner size="md" label="Loading audit log" />
        </div>
      ) : null}

      {data && !error ? (
        data.items.length === 0 ? (
          <Card>
            <EmptyState
              icon={<IconAudit />}
              title={
                entityType ? "No matching audit events" : "No audit events yet"
              }
              description={
                entityType
                  ? "Nothing has been recorded for this entity type. Try another filter."
                  : "Actions taken in your firm will show up here."
              }
              action={
                entityType ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEntityType("");
                      setOffset(0);
                    }}
                  >
                    Clear filter
                  </Button>
                ) : undefined
              }
            />
          </Card>
        ) : (
          <>
            <TableContainer
              className="rounded-2xl border border-ink-100 bg-surface shadow-card"
              aria-busy={loading || undefined}
            >
              <Table className="min-w-[52rem]">
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH>When</TH>
                    <TH>Actor</TH>
                    <TH>Action</TH>
                    <TH>Entity</TH>
                    <TH>Details</TH>
                  </TR>
                </THead>
                <TBody>
                  {data.items.map((log) => (
                    <TR key={log.id} className="align-top">
                      <TD className="align-top">
                        <div className="space-y-0.5 whitespace-nowrap">
                          <p className="text-ink-900">
                            {formatDateTime(log.created_at)}
                          </p>
                          <p className="text-xs text-ink-500">
                            {relativeTime(log.created_at)}
                          </p>
                        </div>
                      </TD>
                      <TD className="align-top">
                        <Badge
                          tone={
                            ACTOR_TONE[log.actor_type] ?? ACTOR_TONE.system
                          }
                        >
                          {titleCaseStatus(log.actor_type)}
                        </Badge>
                      </TD>
                      <TD className="align-top">
                        <div className="space-y-0.5">
                          <p className="font-medium text-ink-900">
                            {auditActionLabel(log.action)}
                          </p>
                          <p className="font-mono text-xs text-ink-500">
                            {log.action}
                          </p>
                        </div>
                      </TD>
                      <TD className="align-top">
                        <div className="space-y-0.5">
                          <p className="text-ink-900">
                            {titleCaseStatus(log.entity_type)}
                          </p>
                          <p
                            className="font-mono text-xs text-ink-500"
                            title={log.entity_id ?? undefined}
                          >
                            {log.entity_id
                              ? log.entity_id.slice(0, 8)
                              : "—"}
                          </p>
                        </div>
                      </TD>
                      <TD className="align-top">
                        <AuditDetails details={log.details} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </TableContainer>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p
                className="flex items-center gap-2 text-xs text-ink-500 tabular-nums"
                role="status"
                aria-live="polite"
              >
                <span>
                  Showing {rangeStart}–{rangeEnd} of {total}
                </span>
                {loading ? <Spinner size="xs" label="Loading page" /> : null}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                  disabled={!canGoPrev}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                  disabled={!canGoNext}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )
      ) : null}
    </div>
  );
}
