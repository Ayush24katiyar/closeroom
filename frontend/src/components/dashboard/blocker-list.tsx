"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconCheck } from "@/components/ui/icons";
import {
  Table,
  TableContainer,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui/table";
import type { CloseBlockerItem } from "@/lib/api/types";
import { formatDate } from "@/lib/utils";
import { BlockerProgress } from "@/components/dashboard/blocker-progress";

function DueLabel({ blocker }: { blocker: CloseBlockerItem }) {
  const label = blocker.due_date
    ? `Due ${formatDate(blocker.due_date)}`
    : "No due date";

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-500">
      <span>{label}</span>
      {blocker.days_overdue > 0 ? (
        <Badge tone="danger">
          Overdue by {blocker.days_overdue}{" "}
          {blocker.days_overdue === 1 ? "day" : "days"}
        </Badge>
      ) : null}
    </div>
  );
}

function CountBadge({
  value,
  tone,
}: {
  value: number;
  tone: "warning" | "info";
}) {
  if (value <= 0) {
    return <span className="text-sm text-ink-400 tabular-nums">0</span>;
  }
  return (
    <Badge tone={tone} className="tabular-nums">
      {value}
    </Badge>
  );
}

function RequestTitle({ blocker }: { blocker: CloseBlockerItem }) {
  return (
    <div className="min-w-0 space-y-1">
      <Link
        href={`/requests/${blocker.request_id}`}
        className="font-medium text-brand-700 underline-offset-4 hover:underline focus-visible:underline"
      >
        {blocker.request_title}
      </Link>
      {blocker.period_label ? (
        <p className="text-xs text-ink-500">{blocker.period_label}</p>
      ) : null}
    </div>
  );
}

export function BlockerList({ blockers }: { blockers: CloseBlockerItem[] }) {
  return (
    <section aria-labelledby="blockers-heading" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2
          id="blockers-heading"
          className="text-xl font-semibold tracking-tight text-ink-950"
        >
          Who is blocking close
        </h2>
        <Badge tone={blockers.length > 0 ? "warning" : "neutral"}>
          {blockers.length} {blockers.length === 1 ? "request" : "requests"}
        </Badge>
      </div>

      {blockers.length === 0 ? (
        <Card>
          <EmptyState
            icon={<IconCheck />}
            title="Nothing is blocking close"
            description="No open requests are waiting on documents or review."
            action={
              <Link
                href="/requests/new"
                className={buttonStyles({ variant: "primary", size: "md" })}
              >
                New request
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <TableContainer className="hidden rounded-2xl border border-ink-100 bg-surface shadow-card md:block">
            <Table>
              <THead>
                <TR className="hover:bg-transparent">
                  <TH>Client</TH>
                  <TH>Request</TH>
                  <TH>Progress</TH>
                  <TH>Waiting on client</TH>
                  <TH>Awaiting review</TH>
                </TR>
              </THead>
              <TBody>
                {blockers.map((blocker) => (
                  <TR key={blocker.request_id}>
                    <TD className="align-top">
                      <span className="font-medium text-ink-900">
                        {blocker.client_name}
                      </span>
                    </TD>
                    <TD className="align-top">
                      <div className="space-y-1">
                        <RequestTitle blocker={blocker} />
                        <DueLabel blocker={blocker} />
                      </div>
                    </TD>
                    <TD className="align-top">
                      <BlockerProgress
                        approved={blocker.approved_items}
                        total={blocker.total_items}
                        pct={blocker.completion_pct}
                      />
                    </TD>
                    <TD className="align-top">
                      <CountBadge
                        value={blocker.pending_items}
                        tone="warning"
                      />
                    </TD>
                    <TD className="align-top">
                      <CountBadge value={blocker.uploaded_items} tone="info" />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableContainer>

          {/* Mobile stacked cards */}
          <ul className="space-y-3 md:hidden">
            {blockers.map((blocker) => (
              <li key={blocker.request_id}>
                <Card className="space-y-3 p-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold tracking-wide text-ink-500 uppercase">
                      {blocker.client_name}
                    </p>
                    <RequestTitle blocker={blocker} />
                    <DueLabel blocker={blocker} />
                  </div>
                  <BlockerProgress
                    approved={blocker.approved_items}
                    total={blocker.total_items}
                    pct={blocker.completion_pct}
                  />
                  <dl className="grid grid-cols-2 gap-3 border-t border-ink-100 pt-3 text-xs">
                    <div className="space-y-1">
                      <dt className="text-ink-500">Waiting on client</dt>
                      <dd>
                        <CountBadge
                          value={blocker.pending_items}
                          tone="warning"
                        />
                      </dd>
                    </div>
                    <div className="space-y-1">
                      <dt className="text-ink-500">Awaiting review</dt>
                      <dd>
                        <CountBadge
                          value={blocker.uploaded_items}
                          tone="info"
                        />
                      </dd>
                    </div>
                  </dl>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
