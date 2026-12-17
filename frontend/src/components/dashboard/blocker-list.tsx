"use client";

import { useState } from "react";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconArrowRight, IconPlus, IconRequests } from "@/components/ui/icons";
import { StatusLabel } from "@/components/ui/status";
import type { CloseBlockerItem } from "@/lib/api/types";
import { filterBlockers } from "@/lib/dashboard/derive";
import type { BlockerFilter } from "@/lib/dashboard/derive";
import { StageBar } from "@/components/dashboard/stage-bar";
import { cn, formatDate, initials } from "@/lib/utils";

const filterOptions: { value: BlockerFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "overdue", label: "Overdue" },
  { value: "waiting", label: "With client" },
];

function BlockerRow({ blocker }: { blocker: CloseBlockerItem }) {
  const overdue = blocker.days_overdue > 0;
  const clientInitials = initials(blocker.client_name) || "—";

  return (
    <li
      className={cn(
        "group relative transition-colors duration-150 hover:bg-ink-50/50",
        overdue &&
          "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-danger",
      )}
    >
      <div className="flex flex-col gap-4 px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:gap-5">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span
            aria-hidden="true"
            className={cn(
              "mt-0.5 hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-paper font-mono text-[11px] font-semibold sm:flex",
              overdue
                ? "border-danger/25 text-danger"
                : "border-ink-200 text-ink-600",
            )}
          >
            {clientInitials}
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="truncate text-[15px] font-semibold tracking-tight text-ink-950">
                {blocker.client_name}
              </p>
              {overdue ? (
                <StatusLabel tone="danger">
                  Overdue by {blocker.days_overdue}{" "}
                  {blocker.days_overdue === 1 ? "day" : "days"}
                </StatusLabel>
              ) : null}
            </div>

            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[13px]">
              <Link
                href={`/requests/${blocker.request_id}`}
                aria-label={`${blocker.request_title} — ${blocker.client_name}`}
                className="font-medium text-brand-700 underline-offset-4 transition-colors duration-150 after:absolute after:inset-0 after:content-[''] hover:text-brand-800 hover:underline"
              >
                {blocker.request_title}
              </Link>
              {blocker.period_label ? (
                <>
                  <span aria-hidden="true" className="text-ink-300">
                    ·
                  </span>
                  <span className="text-ink-600">{blocker.period_label}</span>
                </>
              ) : null}
            </div>

            <p className="mt-1 font-mono text-[11px] text-ink-500">
              {blocker.due_date
                ? `Due ${formatDate(blocker.due_date)}`
                : "No due date"}
            </p>
          </div>
        </div>

        <div className="w-full shrink-0 lg:w-40 xl:w-44">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="font-medium text-ink-700 tabular-nums">
              {blocker.approved_items} of {blocker.total_items} approved
            </span>
            <span className="font-mono text-[11px] text-ink-500 tabular-nums">
              {blocker.completion_pct}%
            </span>
          </div>
          <StageBar
            className="mt-2"
            approved={blocker.approved_items}
            awaitingReview={blocker.uploaded_items}
            withClient={blocker.pending_items}
            label={`${blocker.approved_items} of ${blocker.total_items} approved, ${blocker.uploaded_items} awaiting review, ${blocker.pending_items} waiting on the client`}
          />
        </div>

        <div className="flex shrink-0 items-end gap-6 border-t border-ink-100 pt-3 lg:items-center lg:gap-5 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-[11px] text-ink-500">With client</p>
            <p
              className={cn(
                "mt-1 text-lg leading-none font-semibold tabular-nums",
                blocker.pending_items > 0 ? "text-ink-950" : "text-ink-500",
              )}
            >
              {blocker.pending_items}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-ink-500">To review</p>
            <p
              className={cn(
                "mt-1 text-lg leading-none font-semibold tabular-nums",
                blocker.uploaded_items > 0
                  ? "text-accent-700"
                  : "text-ink-500",
              )}
            >
              {blocker.uploaded_items}
            </p>
          </div>
          <IconArrowRight
            aria-hidden="true"
            className="mb-0.5 hidden h-4 w-4 text-ink-300 transition-colors duration-150 group-hover:text-ink-950 lg:block"
          />
        </div>
      </div>
    </li>
  );
}

export function BlockerList({ blockers }: { blockers: CloseBlockerItem[] }) {
  const [filter, setFilter] = useState<BlockerFilter>("all");
  const visible = filterBlockers(blockers, filter);
  const activeLabel =
    filterOptions.find((option) => option.value === filter)?.label ?? "All";

  const statusMessage =
    blockers.length === 0
      ? "No open requests are blocking close."
      : filter === "all"
        ? `Showing ${visible.length} of ${blockers.length} blocking requests.`
        : `Showing ${visible.length} of ${blockers.length} blocking requests, filtered by ${activeLabel}.`;

  return (
    <section aria-labelledby="blockers-heading" className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="blockers-heading"
            className="text-[15px] font-semibold tracking-tight text-ink-950 sm:text-base"
          >
            Who is blocking close
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-600">
            Open requests with documents missing or awaiting review, soonest due
            first.
          </p>
        </div>

        {blockers.length > 0 ? (
          <div
            role="group"
            aria-label="Filter blocking requests"
            className="inline-flex flex-wrap rounded-lg border border-ink-200 bg-surface p-0.5"
          >
            {filterOptions.map((option) => {
              const active = filter === option.value;
              const count = filterBlockers(blockers, option.value).length;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(option.value)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors duration-150",
                    active
                      ? "bg-ink-950 text-paper"
                      : "text-ink-600 hover:bg-ink-50 hover:text-ink-950",
                  )}
                >
                  <span>{option.label}</span>
                  <span
                    className={cn(
                      "font-mono text-[11px] tabular-nums",
                      active ? "text-paper/70" : "text-ink-500",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {statusMessage}
      </p>

      {blockers.length === 0 ? (
        <div className="mt-4 rounded-xl border border-ink-200 bg-surface py-4">
          <EmptyState
            icon={<IconRequests />}
            title="Nothing is blocking close"
            description="No open requests are waiting on documents or review."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Link
                  href="/requests/new"
                  className={buttonStyles({ variant: "primary", size: "md" })}
                >
                  <IconPlus className="h-4 w-4" />
                  New request
                </Link>
                <Link
                  href="/requests"
                  className={buttonStyles({ variant: "outline", size: "md" })}
                >
                  All requests
                </Link>
              </div>
            }
          />
        </div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-xl border border-ink-200 bg-surface">
          {visible.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-ink-950">
                {filter === "overdue"
                  ? "No requests are past due."
                  : "Nothing is waiting on clients."}
              </p>
              <p className="mt-1 text-[13px] text-ink-600">
                No blocking requests match this filter.
              </p>
              <button
                type="button"
                onClick={() => setFilter("all")}
                className="mt-3 text-[13px] font-medium text-brand-700 underline-offset-4 hover:underline"
              >
                Show all requests
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-ink-100">
              {visible.map((blocker) => (
                <BlockerRow key={blocker.request_id} blocker={blocker} />
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
