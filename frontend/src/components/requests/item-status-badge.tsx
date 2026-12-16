"use client";

import { Badge } from "@/components/ui/badge";
import type { BadgeTone } from "@/components/ui/badge";
import type { RequestItemStatus } from "@/lib/api/types";
import { cn } from "@/lib/utils";

interface ItemStatusStyle {
  tone: BadgeTone;
  label: string;
}

const ITEM_STATUS_STYLES: Record<RequestItemStatus, ItemStatusStyle> = {
  pending: { tone: "neutral", label: "Pending" },
  uploaded: { tone: "info", label: "Uploaded" },
  approved: { tone: "success", label: "Approved" },
  changes_requested: { tone: "warning", label: "Changes requested" },
};

export interface ItemStatusBadgeProps {
  status: RequestItemStatus | string;
  className?: string;
}

export function ItemStatusBadge({
  status,
  className,
}: ItemStatusBadgeProps) {
  const style = ITEM_STATUS_STYLES[status as RequestItemStatus] ?? {
    tone: "neutral" as BadgeTone,
    label: status,
  };
  return (
    <Badge tone={style.tone} className={cn(className)}>
      {style.label}
    </Badge>
  );
}
