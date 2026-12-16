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
  info: "border-info/20 bg-info-soft",
  success: "border-success/20 bg-success-soft",
  warning: "border-warning/25 bg-warning-soft",
  danger: "border-danger/20 bg-danger-soft",
};

const iconToneStyles: Record<AlertTone, string> = {
  info: "text-info",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

function AlertIcon({ tone }: { tone: AlertTone }) {
  const className = cn("mt-0.5 h-5 w-5 shrink-0", iconToneStyles[tone]);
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
        "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm",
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
          <div className="leading-relaxed text-ink-700">{children}</div>
        ) : null}
      </div>
    </div>
  );
});
