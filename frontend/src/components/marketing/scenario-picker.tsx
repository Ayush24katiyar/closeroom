"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { IconCheck, IconFile } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

const scenarios = [
  {
    id: "monthly",
    label: "Monthly close",
    title: "Monthly close",
    description:
      "Recurring bookkeeping clients who send the same documents every month.",
    collect: [
      "Bank statements",
      "Payroll summary",
      "Sales invoices",
      "POS or merchant report",
    ],
    helps: [
      "Save the list as a template and reuse it for every monthly client",
      "Set a due date and let reminders go out automatically",
      "See who is blocking close and approve uploads in one place",
    ],
  },
  {
    id: "onboarding",
    label: "Client onboarding",
    title: "Client onboarding",
    description:
      "A new client’s starting documents, collected once before work begins.",
    collect: [
      "Signed engagement letter",
      "W-9",
      "Prior-year tax return",
      "Business bank statements",
    ],
    helps: [
      "Send one onboarding checklist instead of a welcome-email chain",
      "Clients upload from any browser — no account or password",
      "Approve documents or request a better copy with an optional note",
    ],
  },
  {
    id: "year-end",
    label: "Year-end close",
    title: "Year-end close",
    description: "The larger year-end list, without the inbox follow-up.",
    collect: [
      "Loan statements",
      "Inventory count",
      "Fixed asset additions",
      "Year-end bank statements",
    ],
    helps: [
      "Build the year-end request from a template, then adjust items per client",
      "Reminders go out before the due date and again when items are overdue",
      "Every send, upload, approval and change request stays in the audit log",
    ],
  },
];

const tabBase =
  "rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";

export function ScenarioPicker() {
  const [activeIndex, setActiveIndex] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function selectTab(index: number) {
    setActiveIndex(index);
    tabRefs.current[index]?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const count = scenarios.length;
    let nextIndex: number | null = null;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        nextIndex = (activeIndex + 1) % count;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        nextIndex = (activeIndex - 1 + count) % count;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = count - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    selectTab(nextIndex);
  }

  return (
    <section
      aria-labelledby="scenarios-heading"
      className="border-y border-ink-200 bg-surface"
    >
      <div className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-20">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
            Pick your close
          </p>
          <h2
            id="scenarios-heading"
            className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink-950 sm:text-4xl"
          >
            Not every close looks the same.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-600">
            Start from the checklist you already run. CloseRoom keeps the same
            steps whether it’s a monthly close, a new client or year-end.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Close scenarios"
          className="mt-10 grid gap-1 rounded-xl border border-ink-200 bg-ink-50 p-1 sm:grid-cols-3"
        >
          {scenarios.map((scenario, index) => {
            const selected = index === activeIndex;
            return (
              <button
                key={scenario.id}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`scenario-tab-${scenario.id}`}
                aria-selected={selected}
                aria-controls={`scenario-panel-${scenario.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveIndex(index)}
                onKeyDown={handleKeyDown}
                className={cn(
                  tabBase,
                  selected
                    ? "bg-surface text-ink-950 shadow-sm"
                    : "text-ink-600 hover:bg-ink-100 hover:text-ink-950",
                )}
              >
                {scenario.label}
              </button>
            );
          })}
        </div>

        {scenarios.map((scenario, index) => (
          <div
            key={scenario.id}
            role="tabpanel"
            id={`scenario-panel-${scenario.id}`}
            aria-labelledby={`scenario-tab-${scenario.id}`}
            tabIndex={0}
            hidden={index !== activeIndex}
            className="mt-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600"
          >
            <div className="overflow-hidden rounded-xl border border-ink-200 bg-surface shadow-overlay">
              <div className="grid md:grid-cols-[1.05fr_0.95fr] md:divide-x md:divide-ink-200">
                <div className="p-5 sm:p-6">
                  <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
                    [ What you collect ]
                  </p>
                  <h3 className="mt-2 text-xl font-semibold tracking-[-0.01em] text-ink-950">
                    {scenario.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-600">
                    {scenario.description}
                  </p>
                  <ul className="mt-4 space-y-2">
                    {scenario.collect.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <IconFile className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                        <span className="text-sm text-ink-800">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-5 sm:p-6">
                  <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
                    [ How CloseRoom helps ]
                  </p>
                  <ul className="mt-3 space-y-3">
                    {scenario.helps.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                        <span className="text-sm leading-relaxed text-ink-700">
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        ))}

        <p className="mt-3 text-xs text-ink-500">
          Sample checklists — every item can be edited per client.
        </p>
      </div>
    </section>
  );
}
