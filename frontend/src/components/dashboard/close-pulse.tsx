import type {
  CloseBlockerItem,
  DashboardTotals,
} from "@/lib/api/types";
import {
  getDocumentStageTotals,
  getMaxDaysOverdue,
} from "@/lib/dashboard/derive";
import { StageBar } from "@/components/dashboard/stage-bar";

export function ClosePulse({
  totals,
  blockers,
}: {
  totals: DashboardTotals;
  blockers: CloseBlockerItem[];
}) {
  const stage = getDocumentStageTotals(blockers);
  const maxOverdue = getMaxDaysOverdue(blockers);
  const openRequests = totals.open_requests;
  const openLabel = `${openRequests} open ${openRequests === 1 ? "request" : "requests"}`;

  const legendItems = [
    {
      label: "Approved",
      count: stage.approved,
      swatch: "bg-brand-400",
    },
    {
      label: "Awaiting your review",
      count: stage.awaitingReview,
      swatch: "bg-accent-300",
    },
    {
      label: "With clients",
      count: stage.withClient,
      swatch: "bg-ink-600",
    },
  ];

  return (
    <section
      aria-labelledby="close-pulse-heading"
      className="on-dark relative overflow-hidden rounded-xl border border-ink-800 bg-ink-900 text-paper"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_31px,var(--ledger-rule-on-dark)_31px,var(--ledger-rule-on-dark)_32px)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-accent-500/10 blur-3xl"
      />

      <div className="relative grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-0 lg:p-7">
        <div className="min-w-0 lg:pr-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="close-pulse-heading"
              className="font-mono text-[11px] font-medium tracking-[0.16em] text-ink-300 uppercase"
            >
              Close progress
            </h2>
            <p className="font-mono text-[11px] text-ink-400 tabular-nums">
              {openLabel}
            </p>
          </div>

          {stage.total > 0 ? (
            <>
              <p className="mt-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span className="text-[2.75rem] leading-none font-semibold tracking-[-0.04em] text-paper tabular-nums sm:text-5xl">
                  {stage.approved}
                </span>
                <span className="text-sm text-ink-200">
                  of {stage.total} documents approved
                </span>
                <span className="ml-auto font-mono text-xs text-accent-300 tabular-nums">
                  {stage.approvedPct}%
                </span>
              </p>

              <StageBar
                tone="dark"
                size="md"
                approved={stage.approved}
                awaitingReview={stage.awaitingReview}
                withClient={stage.withClient}
                label={`${stage.approved} approved, ${stage.awaitingReview} awaiting review, ${stage.withClient} with clients`}
                className="mt-5"
              />

              <ul className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-200">
                {legendItems.map((item) => (
                  <li
                    key={item.label}
                    className="inline-flex items-center gap-2"
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-sm ${item.swatch}`}
                    />
                    <span>{item.label}</span>
                    <span className="font-mono text-paper tabular-nums">
                      {item.count}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-200">
                No documents are in flight. Once you send a request, its
                checklist will appear here.
              </p>
              <div
                aria-hidden="true"
                className="mt-5 h-2.5 w-full rounded-full bg-ink-800"
              />
            </>
          )}
        </div>

        <dl className="grid grid-cols-3 gap-4 border-t border-ink-800 pt-5 lg:border-t-0 lg:border-l lg:border-ink-800 lg:pt-0 lg:pl-8">
          <div className="min-w-0">
            <dt className="text-[11px] leading-snug text-ink-300">
              Overdue requests
            </dt>
            <dd
              className={`mt-2 text-[1.75rem] leading-none font-semibold tracking-tight tabular-nums ${
                totals.overdue_requests > 0 ? "text-accent-300" : "text-paper"
              }`}
            >
              {totals.overdue_requests}
            </dd>
            <p className="mt-2 font-mono text-[10px] leading-snug text-ink-400">
              {maxOverdue > 0
                ? `oldest ${maxOverdue} ${maxOverdue === 1 ? "day" : "days"} late`
                : "none past due"}
            </p>
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] leading-snug text-ink-300">
              Open requests
            </dt>
            <dd className="mt-2 text-[1.75rem] leading-none font-semibold tracking-tight text-paper tabular-nums">
              {totals.open_requests}
            </dd>
            <p className="mt-2 font-mono text-[10px] leading-snug text-ink-400">
              in flight
            </p>
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] leading-snug text-ink-300">
              Active clients
            </dt>
            <dd className="mt-2 text-[1.75rem] leading-none font-semibold tracking-tight text-paper tabular-nums">
              {totals.active_clients}
            </dd>
            <p className="mt-2 font-mono text-[10px] leading-snug text-ink-400">
              in your firm
            </p>
          </div>
        </dl>
      </div>
    </section>
  );
}
