"use client";

import { cn } from "@/lib/utils";

export interface BlockerProgressProps {
  approved: number;
  total: number;
  pct: number;
  className?: string;
}

/** Completion bar for one blocker row (approved items / total items). */
export function BlockerProgress({
  approved,
  total,
  pct,
  className,
}: BlockerProgressProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));

  return (
    <div className={cn("min-w-[9rem] space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold text-ink-900 tabular-nums">
          {clamped}%
        </span>
        <span className="text-ink-500 tabular-nums">
          {approved}/{total} approved
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        aria-label={`${approved} of ${total} documents approved`}
        className="h-2 w-full overflow-hidden rounded-full bg-ink-100"
      >
        <div
          className="h-full rounded-full bg-brand-600 transition-[width] duration-300"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
