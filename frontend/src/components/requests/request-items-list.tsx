"use client";

import { RequestItemCard } from "@/components/requests/request-item-card";
import type { RequestItem, RequestStatus } from "@/lib/api/types";

export interface RequestItemsListProps {
  requestId: string;
  items: RequestItem[];
  requestStatus: RequestStatus;
  onChanged: () => Promise<void> | void;
}

export function RequestItemsList({
  requestId,
  items,
  requestStatus,
  onChanged,
}: RequestItemsListProps) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-ink-500">
        This request has no checklist items.
      </p>
    );
  }

  return (
    <ol className="space-y-4">
      {items.map((item, index) => (
        <li key={item.id}>
          <RequestItemCard
            requestId={requestId}
            item={item}
            requestStatus={requestStatus}
            index={index}
            onChanged={onChanged}
          />
        </li>
      ))}
    </ol>
  );
}
