"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { IconExternal, IconFile } from "@/components/ui/icons";
import { ProgressBar } from "@/components/ui/progress";
import { StatusLabel, type StatusTone } from "@/components/ui/status";
import { cn } from "@/lib/utils";

const steps = [
  { id: "request", number: "01", label: "Request" },
  { id: "collect", number: "02", label: "Collect" },
  { id: "review", number: "03", label: "Review" },
  { id: "close", number: "04", label: "Close" },
] as const;

type Item = {
  name: string;
  status: string;
  tone: StatusTone;
};

function PanelTitle({
  title,
  subtitle,
  status,
  tone,
}: {
  title: string;
  subtitle: string;
  status?: string;
  tone?: StatusTone;
}) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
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

function ItemList({ items }: { items: Item[] }) {
  return (
    <ul className="divide-y divide-ink-100">
      {items.map((item) => (
        <li
          key={item.name}
          className="flex flex-col items-start gap-1.5 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-3"
        >
          <span className="flex min-w-0 items-start gap-2.5">
            <IconFile className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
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

function PanelFooter({ children }: { children: string }) {
  return (
    <p className="border-t border-ink-200 px-4 py-3 text-xs leading-relaxed text-ink-600 sm:px-5">
      {children}
    </p>
  );
}

const requestItems: Item[] = [
  { name: "Bank statements (Feb)", status: "Pending", tone: "neutral" },
  { name: "Payroll summary", status: "Pending", tone: "neutral" },
  { name: "Sales invoices", status: "Pending", tone: "neutral" },
  { name: "POS report", status: "Pending", tone: "neutral" },
];

const collectItems: Item[] = [
  {
    name: "Bank statements (Feb)",
    status: "Uploaded — awaiting review",
    tone: "info",
  },
  { name: "Payroll summary", status: "Waiting for you", tone: "neutral" },
  { name: "Sales invoices", status: "Waiting for you", tone: "neutral" },
  { name: "POS report", status: "Waiting for you", tone: "neutral" },
];

const reviewItems: Item[] = [
  { name: "Bank statements (Feb)", status: "Approved", tone: "success" },
  { name: "Payroll summary", status: "Uploaded", tone: "info" },
  { name: "Sales invoices", status: "Uploaded", tone: "info" },
  { name: "POS report", status: "Changes requested", tone: "warning" },
];

const closeItems: Item[] = [
  { name: "Bank statements (Feb)", status: "Approved", tone: "success" },
  { name: "Payroll summary", status: "Approved", tone: "success" },
  { name: "Sales invoices", status: "Approved", tone: "success" },
  { name: "POS report", status: "Approved", tone: "success" },
];

export function LifecycleWalkthrough() {
  const [selected, setSelected] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const isClientView = selected === 1 || selected === 3;

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let next: number | null = null;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        next = (index + 1) % steps.length;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        next = (index - 1 + steps.length) % steps.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = steps.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    setSelected(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="mt-12 grid gap-6 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-start lg:gap-12">
      <div
        role="tablist"
        aria-label="Close month walkthrough"
        className="grid grid-cols-2 gap-1 rounded-xl border border-ink-200 bg-ink-50 p-1 sm:grid-cols-4 lg:grid-cols-1 lg:gap-2 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
      >
        {steps.map((item, index) => {
          const active = selected === index;
          return (
            <button
              key={item.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`how-tab-${item.id}`}
              aria-selected={active}
              aria-controls={`how-panel-${item.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setSelected(index)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:px-4 sm:py-3 lg:rounded-xl lg:border lg:px-4 lg:py-4",
                active
                  ? "bg-surface text-ink-950 shadow-sm lg:border-ink-200 lg:shadow-card"
                  : "text-ink-600 hover:bg-ink-100 hover:text-ink-950 lg:border-transparent lg:bg-transparent lg:shadow-none",
              )}
            >
              <span className="font-mono text-[11px] text-ink-500 tabular-nums">
                {item.number}
              </span>
              <span className="text-sm font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div>
        <div className="overflow-hidden rounded-xl border border-ink-200 bg-surface shadow-overlay">
          <div className="flex items-center justify-between gap-3 border-b border-ink-200 px-4 py-3 sm:px-5">
            <span className="flex items-center gap-2 text-sm font-semibold text-ink-950">
              <span
                aria-hidden="true"
                className="inline-block h-1.5 w-1.5 rounded-full bg-brand-600"
              />
              CloseRoom
            </span>
            <span className="font-mono text-[11px] text-ink-500">
              {isClientView ? "Sample · Client view" : "Sample · Firm view"}
            </span>
          </div>

          <div
            role="tabpanel"
            id="how-panel-request"
            aria-labelledby="how-tab-request"
            tabIndex={0}
            hidden={selected !== 0}
            className="min-h-[24rem] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 sm:min-h-[25rem]"
          >
            <PanelTitle
              title="Monthly close · March"
              subtitle="Harbor Cafe LLC · Due Apr 8"
              status="Sent"
              tone="info"
            />
            <div className="border-b border-ink-200 bg-ink-50 px-4 py-3 sm:px-5">
              <div className="flex items-start gap-2.5">
                <IconExternal className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" />
                <div>
                  <p className="text-xs font-medium text-ink-950">
                    Magic link ready — send this to your client
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink-600">
                    Expires Apr 8, 6:00 PM. Anyone with this link can view and
                    upload documents for this request.
                  </p>
                </div>
              </div>
            </div>
            <ItemList items={requestItems} />
            <PanelFooter>
              Build the checklist once, set a due date and send one link.
              Clients open it in any browser — no account, no password.
            </PanelFooter>
          </div>

          <div
            role="tabpanel"
            id="how-panel-collect"
            aria-labelledby="how-tab-collect"
            tabIndex={0}
            hidden={selected !== 1}
            className="min-h-[24rem] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 sm:min-h-[25rem]"
          >
            <PanelTitle
              title="Monthly close · March"
              subtitle="Harbor Cafe LLC · Due Apr 8"
            />
            <ItemList items={collectItems} />
            <div className="border-t border-ink-200 px-4 py-3 sm:px-5">
              <p className="text-[11px] font-medium text-ink-600">
                Your checklist progress
              </p>
              <div className="mt-2 flex items-center gap-3">
                <ProgressBar
                  value={0}
                  tone="brand"
                  size="sm"
                  className="flex-1"
                  label="Checklist progress"
                />
                <span className="font-mono text-[11px] text-ink-600 tabular-nums whitespace-nowrap">
                  0 of 4 approved
                </span>
              </div>
              <p className="mt-2 text-xs text-ink-600">
                PDF, PNG, JPG, WEBP, CSV, XLSX, DOCX or TXT — up to 20 MB.
              </p>
            </div>
            <div className="border-t border-ink-200 px-4 py-3 sm:px-5">
              <p className="text-[11px] font-medium text-ink-600">Reminders</p>
              <div className="mt-1.5 flex flex-col gap-1.5">
                <StatusLabel tone="success" className="text-xs">
                  Sent Apr 1, 9:00 AM
                </StatusLabel>
                <StatusLabel tone="info" className="text-xs">
                  Scheduled for Apr 5, 9:00 AM
                </StatusLabel>
              </div>
            </div>
            <PanelFooter>
              Clients upload from phone or desktop while reminders go out
              before the due date and again when items are overdue.
            </PanelFooter>
          </div>

          <div
            role="tabpanel"
            id="how-panel-review"
            aria-labelledby="how-tab-review"
            tabIndex={0}
            hidden={selected !== 2}
            className="min-h-[24rem] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 sm:min-h-[25rem]"
          >
            <PanelTitle
              title="Monthly close · March"
              subtitle="Harbor Cafe LLC · 4 items"
              status="In progress"
              tone="info"
            />
            <ItemList items={reviewItems} />
            <div className="border-t border-ink-200 px-4 py-3 sm:px-5">
              <p className="text-[11px] font-medium text-ink-600">
                Note for the client (optional)
              </p>
              <p className="mt-1.5 rounded-lg border border-ink-200 bg-ink-50 px-3 py-2 text-xs leading-relaxed text-ink-900">
                Please upload all three months of bank statements, not just
                March.
              </p>
              <div
                aria-hidden="true"
                className="mt-2.5 flex flex-wrap items-center gap-2"
              >
                <span className="inline-flex h-8 items-center rounded-full bg-brand-700 px-3 text-xs font-medium text-paper">
                  Send request
                </span>
                <span className="inline-flex h-8 items-center rounded-full border border-ink-300 bg-surface px-3 text-xs font-medium text-ink-900">
                  Cancel
                </span>
              </div>
            </div>
            <PanelFooter>
              Approve each upload or request a better copy with an optional
              note. The client sees exactly what to fix and can re-upload.
            </PanelFooter>
          </div>

          <div
            role="tabpanel"
            id="how-panel-close"
            aria-labelledby="how-tab-close"
            tabIndex={0}
            hidden={selected !== 3}
            className="min-h-[24rem] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 sm:min-h-[25rem]"
          >
            <PanelTitle
              title="Monthly close · March"
              subtitle="Harbor Cafe LLC · Due Apr 8"
            />
            <ItemList items={closeItems} />
            <div className="border-t border-ink-200 px-4 py-3 sm:px-5">
              <p className="text-[11px] font-medium text-ink-600">
                Your checklist progress
              </p>
              <div className="mt-2 flex items-center gap-3">
                <ProgressBar
                  value={100}
                  tone="success"
                  size="sm"
                  className="flex-1"
                  label="Checklist progress"
                />
                <span className="font-mono text-[11px] text-ink-600 tabular-nums whitespace-nowrap">
                  4 of 4 approved
                </span>
              </div>
              <p className="mt-2 text-xs text-ink-600">
                All documents approved. No further action is needed.
              </p>
            </div>
            <PanelFooter>
              Every item approved, nothing left to chase — and every send,
              upload and approval stays in the audit log.
            </PanelFooter>
          </div>
        </div>
        <p className="mt-3 text-xs text-ink-500">
          Illustrative sample screens with fictional client names and data.
        </p>
      </div>
    </div>
  );
}
