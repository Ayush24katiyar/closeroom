"use client";

import { forwardRef } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import {
  IconAlert,
  IconCheck,
  IconInfo,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export type AlertTone = "info" | "success" | "warning" | "danger";

export interface AlertProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  tone?: AlertTone;
  /** Optional bold heading rendered above the body. */
  title?: ReactNode;
}

const toneStyles: Record<AlertTone, string> = {
  info: "border-l-info bg-info-soft/40",
  success: "border-l-success bg-success-soft/40",
  warning: "border-l-warning bg-warning-soft/50",
  danger: "border-l-danger bg-danger-soft/40",
};

const textToneStyles: Record<AlertTone, string> = {
  info: "text-info",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

function AlertIcon({ tone }: { tone: AlertTone }) {
  const className = cn("mt-0.5 h-4 w-4 shrink-0", textToneStyles[tone]);
  if (tone === "success") return <IconCheck className={className} />;
  if (tone === "info") return <IconInfo className={className} />;
  return <IconAlert className={className} />;
}

export const Alert = forwardRef<HTMLDivElement, AlertProps>(function Alert(
  { tone = "info", title, className, children, role, ...props },
  ref,
) {
  const liveRole =
    role ?? (tone === "danger" || tone === "warning" ? "alert" : "status");

  return (
    <div
      ref={ref}
      role={liveRole}
      className={cn(
        "flex items-start gap-3 rounded-md border-y border-r border-l-2 border-y-ink-200 border-r-ink-200 px-3.5 py-3 text-sm",
        toneStyles[tone],
        className,
      )}
      {...props}
    >
      <AlertIcon tone={tone} />
      <div className="min-w-0 flex-1 space-y-1">
        {title ? (
          <p className="leading-snug font-semibold text-ink-950">{title}</p>
        ) : null}
        {children ? (
          <div className="leading-relaxed text-ink-800">{children}</div>
        ) : null}
      </div>
    </div>
  );
});
