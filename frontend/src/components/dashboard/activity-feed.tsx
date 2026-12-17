import Link from "next/link";
import { IconArrowRight } from "@/components/ui/icons";
import type { AuditActorType } from "@/lib/api/types";
import type { ActivityItem } from "@/lib/dashboard/derive";
import { relativeTime } from "@/lib/utils";

const actorLabels: Record<AuditActorType, string> = {
  user: "Firm",
  client: "Client",
  system: "System",
};

const actorDots: Record<AuditActorType, string> = {
  user: "bg-brand-600",
  client: "bg-info",
  system: "bg-ink-400",
};

export function ActivityFeed({
  items,
  error = null,
}: {
  items: ActivityItem[];
  error?: string | null;
}) {
  return (
    <section
      aria-labelledby="activity-heading"
      className="overflow-hidden rounded-xl border border-ink-200 bg-surface"
    >
      <div className="flex items-center justify-between gap-3 border-b border-ink-100 px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <h2
            id="activity-heading"
            className="text-[15px] font-semibold tracking-tight text-ink-950"
          >
            Recent activity
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-600">
            Latest actions in your firm.
          </p>
        </div>
        <Link
          href="/audit"
          className="inline-flex shrink-0 items-center gap-1 rounded-sm text-xs font-medium text-brand-700 underline-offset-4 hover:underline"
        >
          Audit log
          <IconArrowRight aria-hidden="true" className="h-3 w-3" />
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="px-4 py-5 text-[13px] leading-relaxed text-ink-600 sm:px-5">
          {error
            ? `Couldn't load recent activity: ${error}`
            : "No activity recorded yet."}
        </p>
      ) : (
        <ol className="px-4 py-1 sm:px-5">
          {items.map((item, index) => {
            const labelClassName =
              "text-[13px] font-medium text-ink-900 underline-offset-4 hover:underline";
            const labelContent = (
              <>
                <span className="sr-only">{actorLabels[item.actorType]}: </span>
                {item.label}
              </>
            );

            return (
              <li key={item.id} className="relative flex gap-3 py-2.5">
                {index < items.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-[1.35rem] bottom-[-0.6rem] left-[3px] w-px bg-ink-100"
                  />
                ) : null}
                <span
                  aria-hidden="true"
                  className={`relative mt-1.5 h-[7px] w-[7px] shrink-0 rounded-full ${actorDots[item.actorType]}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    {item.href ? (
                      <Link href={item.href} className={labelClassName}>
                        {labelContent}
                      </Link>
                    ) : (
                      <p className={labelClassName}>{labelContent}</p>
                    )}
                    <span className="shrink-0 font-mono text-[10.5px] text-ink-500">
                      {relativeTime(item.createdAt)}
                    </span>
                  </div>
                  <p
                    className="mt-0.5 truncate text-xs text-ink-600"
                    title={`${item.subject}${item.context ? ` · ${item.context}` : ""}`}
                  >
                    {item.subject}
                    {item.context ? ` · ${item.context}` : ""}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
