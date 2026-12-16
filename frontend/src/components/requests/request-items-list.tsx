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
      <div className="rounded-lg border border-ink-200 bg-surface px-4 py-8 text-center text-sm text-ink-600">
        This request has no checklist items.
      </div>
    );
  }

  return (
    <ol className="divide-y divide-ink-100 overflow-hidden rounded-lg border border-ink-200 bg-surface">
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
