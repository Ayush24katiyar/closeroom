"use client";

import { Badge } from "@/components/ui/badge";
import type { BadgeTone } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Reminder, ReminderStatus } from "@/lib/api/types";
import { formatDateTime, titleCaseStatus } from "@/lib/utils";

const REMINDER_TONES: Record<ReminderStatus, BadgeTone> = {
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
    <Card>
      <CardHeader>
        <CardTitle as="h2">Reminders</CardTitle>
        <CardDescription>
          Scheduled and sent reminder emails for this request.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {reminders.length === 0 ? (
          <p className="text-sm text-ink-500">
            No reminders scheduled or sent yet.
          </p>
        ) : (
          <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100">
            {reminders.map((reminder) => {
              const tone = REMINDER_TONES[reminder.status] ?? "neutral";
              const whenLabel = reminder.sent_at
                ? `Sent ${formatDateTime(reminder.sent_at)}`
                : `Scheduled for ${formatDateTime(reminder.scheduled_for)}`;
              return (
                <li
                  key={reminder.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink-900">
                      <span>{titleCaseStatus(reminder.kind)}</span>
                      <Badge tone={tone}>{titleCaseStatus(reminder.status)}</Badge>
                    </p>
                    <p className="truncate text-sm text-ink-600">
                      {reminder.recipient_email}
                    </p>
                  </div>
                  <p className="shrink-0 text-xs text-ink-500 sm:text-right">
                    {whenLabel}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
