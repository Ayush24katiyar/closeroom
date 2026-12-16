"use client";

import { cn } from "@/lib/utils";

export interface SummaryCellProps {
  label: string;
  value: number;
  hint: string;
  tone?: "default" | "danger";
  className?: string;
}

/** One cell of the dashboard summary strip; hairlines come from the parent grid. */
export function SummaryCell({
  label,
  value,
  hint,
  tone = "default",
  className,
}: SummaryCellProps) {
  const danger = tone === "danger";

  return (
    <div
      className={cn(
        "border-t border-l border-ink-100 bg-surface p-4 sm:p-5",
        className,
      )}
    >
      <p className="text-xs leading-snug text-ink-500">{label}</p>
      <p
        className={cn(
          "mt-1.5 text-2xl leading-none font-semibold tracking-tight tabular-nums sm:text-[1.75rem]",
          danger ? "text-danger" : "text-ink-950",
        )}
      >
        {value}
      </p>
      <p className="mt-2 text-xs leading-snug text-ink-500">{hint}</p>
    </div>
  );
}
