"use client";

import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface StatCardProps {
  label: string;
  value: number;
  hint: string;
  icon: ReactNode;
  tone?: "default" | "danger";
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
  className,
}: StatCardProps) {
  const danger = tone === "danger";

  return (
    <Card
      className={cn(
        "flex flex-col gap-3 p-4 sm:p-5",
        danger && "border-danger/20 bg-danger-soft",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs leading-snug font-semibold tracking-wide text-ink-500 uppercase">
          {label}
        </p>
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg [&>svg]:h-4 [&>svg]:w-4",
            danger
              ? "bg-surface text-danger"
              : "bg-brand-50 text-brand-700",
          )}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      <div className="space-y-1">
        <p
          className={cn(
            "text-3xl leading-none font-semibold tracking-tight tabular-nums",
            danger ? "text-danger" : "text-ink-950",
          )}
        >
          {value}
        </p>
        <p className="text-xs leading-relaxed text-ink-500">{hint}</p>
      </div>
    </Card>
  );
}
