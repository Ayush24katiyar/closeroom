"use client";

import { StatusLabel } from "@/components/ui/status";
import type { StatusTone } from "@/components/ui/status";
import type { RequestStatus } from "@/lib/api/types";
import { cn } from "@/lib/utils";

interface StatusStyle {
  tone: StatusTone;
  label: string;
}

const STATUS_STYLES: Record<RequestStatus, StatusStyle> = {
  draft: { tone: "neutral", label: "Draft" },
  sent: { tone: "info", label: "Sent" },
  in_progress: { tone: "brand", label: "In progress" },
  complete: { tone: "success", label: "Complete" },
  cancelled: { tone: "neutral", label: "Cancelled" },
};

export interface RequestStatusBadgeProps {
  status: RequestStatus | string;
  className?: string;
}

export function RequestStatusBadge({
  status,
  className,
}: RequestStatusBadgeProps) {
  const style = STATUS_STYLES[status as RequestStatus] ?? {
    tone: "neutral" as StatusTone,
    label: status,
  };
  return (
    <StatusLabel tone={style.tone} className={cn(className)}>
      {style.label}
    </StatusLabel>
  );
}
