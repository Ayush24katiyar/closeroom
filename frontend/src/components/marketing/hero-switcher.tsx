"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { IconCheck, IconFile } from "@/components/ui/icons";
import { ProgressBar } from "@/components/ui/progress";
import { StatusLabel, type StatusTone } from "@/components/ui/status";
import { cn } from "@/lib/utils";

const tabs = [
  {
    id: "hero-tab-request",
    panelId: "hero-panel-request",
    label: "Request",
    ariaLabel: "Request documents",
  },
  {
    id: "hero-tab-blockers",
    panelId: "hero-panel-blockers",
    label: "Blockers",
    ariaLabel: "Spot blockers",
  },
  {
    id: "hero-tab-approve",
    panelId: "hero-panel-approve",
    label: "Approve",
    ariaLabel: "Approve and close",
  },
] as const;

interface BlockerRow {
  client: string;
  detail: string;
  status: string;
  tone: StatusTone;
  progress: number;
  progressLabel: string;
}

const totals: { label: string; value: string }[] = [
  { label: "Waiting on clients", value: "3" },
  { label: "Overdue requests", value: "2" },
  { label: "Awaiting your review", value: "1" },
];

const blockers: BlockerRow[] = [
  {
    client: "Harbor Cafe LLC",
    detail: "Monthly close · March",
    status: "Overdue by 3 days",
    tone: "danger",
    progress: 40,
    progressLabel: "2 of 5 approved",
  },
  {
    client: "Northside Dental",
    detail: "Payroll support · February",
    status: "Due in 2 days",
    tone: "warning",
    progress: 67,
    progressLabel: "4 of 6 approved",
  },
  {
    client: "Juniper Yoga Studio",
    detail: "Monthly close · March",
    status: "Overdue by 1 day",
    tone: "danger",
    progress: 25,
    progressLabel: "1 of 4 approved",
  },
  {
    client: "Cedar Ridge Contracting",
    detail: "Year-end close · December",
    status: "Due in 5 days",
    tone: "neutral",
    progress: 75,
    progressLabel: "3 of 4 approved",
  },
];

interface ItemRow {
  name: string;
  status: string;
  tone: StatusTone;
}

const requestItems: ItemRow[] = [
  { name: "Bank statements (Feb)", status: "Approved", tone: "success" },
  {
    name: "Payroll summary",
    status: "Uploaded — awaiting review",
    tone: "info",
  },
  { name: "Sales invoices", status: "Waiting for you", tone: "neutral" },
  { name: "POS report", status: "Changes requested", tone: "warning" },
];

const reviewItems: ItemRow[] = [
  { name: "Bank statements (Feb)", status: "Approved", tone: "success" },
  { name: "Payroll summary", status: "Uploaded", tone: "info" },
  { name: "Sales invoices", status: "Uploaded", tone: "info" },
  { name: "Loan statement", status: "Approved", tone: "success" },
];

function ItemList({ items }: { items: ItemRow[] }) {
  return (
    <ul className="divide-y divide-ink-100">
      {items.map((item) => (
        <li
          key={item.name}
          className="flex flex-col items-start gap-1.5 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-3"
        >
          <span className="flex min-w-0 items-start gap-2.5">
            <IconFile
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-ink-400"
            />
            <span className="truncate text-sm font-medium text-ink-950">
              {item.name}
            </span>
          </span>
          <StatusLabel tone={item.tone} className="shrink-0 text-xs">
            {item.status}
          </StatusLabel>
        </li>
      ))}
    </ul>
  );
}

function PanelTitle({
  title,
  subtitle,
  status,
  tone = "neutral",
}: {
  title: string;
  subtitle: string;
  status?: string;
  tone?: StatusTone;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-ink-200 px-4 py-3.5 sm:px-5">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink-950">{title}</p>
        <p className="mt-0.5 truncate text-xs text-ink-500">{subtitle}</p>
      </div>
      {status ? (
        <StatusLabel tone={tone} className="shrink-0 text-xs">
          {status}
        </StatusLabel>
      ) : null}
    </div>
  );
}

export function HeroSwitcher() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function selectTab(index: number, focus: boolean) {
    const next = (index + tabs.length) % tabs.length;
    setActive(next);
    if (focus) tabRefs.current[next]?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number | null = null;
    if (event.key === "ArrowRight") next = index + 1;
    else if (event.key === "ArrowLeft") next = index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;

    if (next === null) return;
    event.preventDefault();
    selectTab(next, true);
  }

  return (
    <>
      <div
        role="tablist"
        aria-label="CloseRoom sample views"
        className="grid grid-cols-3 gap-1 rounded-xl border border-ink-200 bg-ink-50 p-1"
      >
        {tabs.map((tab, index) => {
          const selected = index === active;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={tab.id}
              aria-label={tab.ariaLabel}
              aria-selected={selected}
              aria-controls={tab.panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => selectTab(index, false)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                "rounded-lg px-2 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:text-[13px]",
                selected
                  ? "bg-surface text-ink-950 shadow-sm"
                  : "text-ink-600 hover:bg-ink-100 hover:text-ink-950",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border border-ink-200 bg-surface shadow-overlay">
        <div className="flex items-center justify-between gap-3 border-b border-ink-200 px-4 py-3 sm:px-5">
          <span className="flex items-center gap-2 text-sm font-semibold text-ink-950">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-brand-600"
            />
            CloseRoom
          </span>
          <span className="font-mono text-[11px] text-ink-500">
            {active === 0 ? "Sample · Client view" : "Sample · Firm view"}
          </span>
        </div>

        <div
          role="tabpanel"
          id="hero-panel-request"
          aria-labelledby="hero-tab-request"
          tabIndex={0}
          hidden={active !== 0}
          className="min-h-[22rem] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 sm:min-h-[23rem]"
        >
          <div>
            <PanelTitle
              title="Monthly close · March"
              subtitle="Harbor Cafe LLC · Due Apr 8"
            />
            <ItemList items={requestItems} />
            <div className="border-t border-ink-200 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-3">
                <ProgressBar
                  value={25}
                  tone="brand"
                  size="sm"
                  className="flex-1"
                  label="Harbor Cafe LLC upload progress"
                />
                <span className="shrink-0 font-mono text-[11px] text-ink-500 tabular-nums">
                  1 of 4 approved
                </span>
              </div>
              <p className="mt-2 text-xs text-ink-600">
                One secure link. No account or password to upload.
              </p>
            </div>
          </div>
        </div>

        <div
          role="tabpanel"
          id="hero-panel-blockers"
          aria-labelledby="hero-tab-blockers"
          tabIndex={0}
          hidden={active !== 1}
          className="min-h-[22rem] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 sm:min-h-[23rem]"
        >
          <div>
            <div className="grid grid-cols-3 divide-x divide-ink-100 border-b border-ink-200">
              {totals.map((total) => (
                <div key={total.label} className="px-4 py-3 sm:px-5">
                  <p className="text-2xl leading-none font-semibold tracking-tight text-ink-950 tabular-nums">
                    {total.value}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-tight text-ink-500">
                    {total.label}
                  </p>
                </div>
              ))}
            </div>
            <ul className="divide-y divide-ink-100">
              {blockers.map((row) => (
                <li key={row.client} className="px-4 py-3.5 sm:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-950">
                        {row.client}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-ink-500">
                        {row.detail}
                      </p>
                    </div>
                    <StatusLabel tone={row.tone} className="shrink-0 text-xs">
                      {row.status}
                    </StatusLabel>
                  </div>
                  <div className="mt-2.5 flex items-center gap-3">
                    <ProgressBar
                      value={row.progress}
                      tone={row.progress === 100 ? "success" : "brand"}
                      size="sm"
                      className="flex-1"
                      label={`Progress for ${row.client}`}
                    />
                    <span className="w-[6.5rem] shrink-0 text-right font-mono text-[11px] text-ink-500 tabular-nums">
                      {row.progressLabel}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div
          role="tabpanel"
          id="hero-panel-approve"
          aria-labelledby="hero-tab-approve"
          tabIndex={0}
          hidden={active !== 2}
          className="min-h-[22rem] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 sm:min-h-[23rem]"
        >
          <div>
            <PanelTitle
              title="Year-end close"
              subtitle="Cedar Ridge Contracting · 4 items"
              status="In progress"
              tone="info"
            />
            <ItemList items={reviewItems} />
            <div className="border-t border-ink-200 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-3">
                <ProgressBar
                  value={50}
                  tone="brand"
                  size="sm"
                  className="flex-1"
                  label="Progress for Cedar Ridge Contracting"
                />
                <span className="shrink-0 font-mono text-[11px] text-ink-500 tabular-nums">
                  2 of 4 approved
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mt-3 flex flex-wrap items-center gap-2"
              >
                <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-700 px-3 text-xs font-medium text-paper">
                  <IconCheck className="h-3.5 w-3.5" />
                  Approve
                </span>
                <span className="inline-flex h-8 items-center rounded-full border border-ink-300 bg-surface px-3 text-xs font-medium text-ink-900">
                  Request changes
                </span>
              </div>
              <p className="mt-2 text-xs text-ink-600">
                Approve an upload — or request changes with an optional note.
                The client sees exactly what to fix.
              </p>
            </div>
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs text-ink-500">
        Illustrative sample views with fictional client names and data.
      </p>
    </>
  );
}
