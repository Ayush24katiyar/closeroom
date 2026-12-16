import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type StatusTone =
  | "neutral"
  | "brand"
  | "success"
  | "warning"
  | "danger"
  | "info";

const toneBg: Record<StatusTone, string> = {
  neutral: "bg-ink-400",
  brand: "bg-brand-600",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
};

const toneText: Record<StatusTone, string> = {
  neutral: "text-ink-600",
  brand: "text-brand-800",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
};

export function StatusDot({
  tone = "neutral",
  className,
}: {
  tone?: StatusTone;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block h-1.5 w-1.5 shrink-0 rounded-full",
        toneBg[tone],
        className,
      )}
    />
  );
}

export function StatusLabel({
  tone = "neutral",
  children,
  className,
  dot = true,
}: {
  tone?: StatusTone;
  children: ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[13px] font-medium leading-5 whitespace-nowrap",
        toneText[tone],
        className,
      )}
    >
      {dot ? <StatusDot tone={tone} /> : null}
      {children}
    </span>
  );
}
