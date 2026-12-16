"use client";

import { Badge } from "@/components/ui/badge";
import type { BadgeTone } from "@/components/ui/badge";
import type { RequestStatus } from "@/lib/api/types";
import { cn } from "@/lib/utils";

interface StatusStyle {
  tone: BadgeTone;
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
    tone: "neutral" as BadgeTone,
    label: status,
  };
  return (
    <Badge tone={style.tone} className={cn(className)}>
      {style.label}
    </Badge>
  );
}
