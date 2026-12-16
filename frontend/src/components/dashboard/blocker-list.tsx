"use client";

import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress";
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
import type { CloseBlockerItem } from "@/lib/api/types";
import { cn, formatDate } from "@/lib/utils";

function DueLabel({ blocker }: { blocker: CloseBlockerItem }) {
  const label = blocker.due_date
    ? `Due ${formatDate(blocker.due_date)}`
    : "No due date";

  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-500">
      <span className={cn(blocker.due_date && "font-mono")}>{label}</span>
      {blocker.days_overdue > 0 ? (
        <StatusLabel tone="danger" className="text-xs">
          Overdue by {blocker.days_overdue}{" "}
          {blocker.days_overdue === 1 ? "day" : "days"}
        </StatusLabel>
      ) : null}
    </div>
  );
}

function BlockerProgress({
  blocker,
  className,
}: {
  blocker: CloseBlockerItem;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(blocker.completion_pct)));

  return (
    <div className={cn("min-w-[9rem] space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
        <span className="text-ink-700">
          {blocker.approved_items} of {blocker.total_items} approved
        </span>
        <span className="text-ink-500">{pct}%</span>
      </div>
      <ProgressBar
        value={pct}
        label={`${blocker.approved_items} of ${blocker.total_items} documents approved`}
        tone="brand"
        size="sm"
      />
    </div>
  );
}

function CountValue({ value }: { value: number }) {
  return (
    <span
      className={cn(
        "text-sm tabular-nums",
        value > 0 ? "font-medium text-ink-900" : "text-ink-400",
      )}
    >
      {value}
    </span>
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
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2
          id="blockers-heading"
          className="text-lg font-semibold tracking-tight text-ink-950"
        >
          Who is blocking close
        </h2>
        <span className="text-sm text-ink-500 tabular-nums">
          {blockers.length} {blockers.length === 1 ? "request" : "requests"}
        </span>
      </div>

      {blockers.length === 0 ? (
        <Card>
          <EmptyState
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
          <TableContainer className="hidden md:block">
            <Table>
              <THead>
                <TR className="hover:bg-transparent">
                  <TH>Client</TH>
                  <TH>Request</TH>
                  <TH>Progress</TH>
                  <TH className="text-right">Waiting on client</TH>
                  <TH className="text-right">Awaiting review</TH>
                </TR>
              </THead>
              <TBody>
                {blockers.map((blocker) => (
                  <TR key={blocker.request_id}>
                    <TD className="align-top">
                      <span className="font-medium text-ink-950">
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
                      <BlockerProgress blocker={blocker} />
                    </TD>
                    <TD className="align-top text-right">
                      <CountValue value={blocker.pending_items} />
                    </TD>
                    <TD className="align-top text-right">
                      <CountValue value={blocker.uploaded_items} />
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
                    <p className="text-sm font-medium text-ink-950">
                      {blocker.client_name}
                    </p>
                    <RequestTitle blocker={blocker} />
                    <DueLabel blocker={blocker} />
                  </div>
                  <BlockerProgress blocker={blocker} />
                  <dl className="grid grid-cols-2 gap-3 border-t border-ink-100 pt-3 text-xs">
                    <div className="space-y-1">
                      <dt className="text-ink-500">Waiting on client</dt>
                      <dd>
                        <CountValue value={blocker.pending_items} />
                      </dd>
                    </div>
                    <div className="space-y-1">
                      <dt className="text-ink-500">Awaiting review</dt>
                      <dd>
                        <CountValue value={blocker.uploaded_items} />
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
