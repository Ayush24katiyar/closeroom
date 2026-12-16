"use client";

import { StatusLabel } from "@/components/ui/status";
import type { StatusTone } from "@/components/ui/status";
import type { Reminder, ReminderStatus } from "@/lib/api/types";
import { formatDateTime, titleCaseStatus } from "@/lib/utils";

const REMINDER_TONES: Record<ReminderStatus, StatusTone> = {
  scheduled: "info",
  sent: "success",
  failed: "danger",
  cancelled: "neutral",
};

export interface RequestRemindersProps {
  reminders: Reminder[];
}

export function RequestReminders({ reminders }: RequestRemindersProps) {
  return (
    <section className="rounded-lg border border-ink-200 bg-surface">
      <div className="border-b border-ink-100 px-4 py-4 sm:px-5">
        <h2 className="text-base font-semibold tracking-tight text-ink-950">
          Reminders
        </h2>
        <p className="mt-1 text-sm text-ink-600">
          Scheduled and sent reminder emails for this request.
        </p>
      </div>
      {reminders.length === 0 ? (
        <p className="px-4 py-5 text-sm text-ink-500 sm:px-5">
          No reminders scheduled or sent yet.
        </p>
      ) : (
        <ul className="divide-y divide-ink-100">
          {reminders.map((reminder) => {
            const tone = REMINDER_TONES[reminder.status] ?? "neutral";
            const whenLabel = reminder.sent_at
              ? `Sent ${formatDateTime(reminder.sent_at)}`
              : `Scheduled for ${formatDateTime(reminder.scheduled_for)}`;
            return (
              <li
                key={reminder.id}
                className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="text-sm font-medium text-ink-900">
                      {titleCaseStatus(reminder.kind)}
                    </p>
                    <StatusLabel tone={tone}>
                      {titleCaseStatus(reminder.status)}
                    </StatusLabel>
                  </div>
                  <p className="truncate text-[13px] text-ink-600">
                    {reminder.recipient_email}
                  </p>
                </div>
                <p className="shrink-0 font-mono text-xs tabular-nums text-ink-500 sm:text-right">
                  {whenLabel}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
