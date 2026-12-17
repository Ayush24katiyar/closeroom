import Link from "next/link";
import { IconArrowRight, IconFile } from "@/components/ui/icons";
import type { CloseBlockerItem } from "@/lib/api/types";
import { getReviewQueue } from "@/lib/dashboard/derive";

export function ReviewQueue({ blockers }: { blockers: CloseBlockerItem[] }) {
  const queue = getReviewQueue(blockers);
  const top = queue.slice(0, 5);
  const totalUploads = queue.reduce(
    (sum, blocker) => sum + Math.max(0, blocker.uploaded_items),
    0,
  );

  const subtitle =
    totalUploads === 0
      ? "No uploads need a decision."
      : `${totalUploads} ${totalUploads === 1 ? "document" : "documents"} across ${queue.length} ${queue.length === 1 ? "request" : "requests"}`;

  return (
    <section
      aria-labelledby="review-queue-heading"
      className="overflow-hidden rounded-xl border border-ink-200 bg-surface"
    >
      <div className="flex items-start justify-between gap-3 border-b border-ink-100 px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <h2
            id="review-queue-heading"
            className="text-[15px] font-semibold tracking-tight text-ink-950"
          >
            Awaiting your review
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-600">{subtitle}</p>
        </div>
        {totalUploads > 0 ? (
          <span
            aria-hidden="true"
            className="flex h-7 min-w-[1.75rem] shrink-0 items-center justify-center rounded-md border border-accent-200 bg-accent-50 px-1.5 font-mono text-xs font-semibold text-accent-700 tabular-nums"
          >
            {totalUploads}
          </span>
        ) : null}
      </div>

      {queue.length === 0 ? (
        <p className="px-4 py-5 text-[13px] leading-relaxed text-ink-600 sm:px-5">
          When a client uploads a document, it shows up here for approval.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-ink-100">
            {top.map((blocker) => (
              <li key={blocker.request_id}>
                <Link
                  href={`/requests/${blocker.request_id}`}
                  className="group flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-ink-50/60 sm:px-5"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-accent-200 bg-accent-50 text-accent-700"
                  >
                    <IconFile className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-ink-950">
                      {blocker.client_name}
                    </span>
                    <span className="mt-0.5 flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate text-xs text-ink-500">
                        {blocker.request_title}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-ink-600 tabular-nums">
                        {blocker.uploaded_items} to review
                      </span>
                    </span>
                  </span>
                  <IconArrowRight
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 text-ink-300 transition-colors duration-150 group-hover:text-ink-950"
                  />
                </Link>
              </li>
            ))}
          </ul>

          {queue.length > 5 ? (
            <div className="border-t border-ink-100 px-4 py-2.5 sm:px-5">
              <Link
                href="/requests?status=in_progress"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 underline-offset-4 hover:underline"
              >
                View all open requests
                <IconArrowRight
                  aria-hidden="true"
                  className="h-3 w-3"
                />
              </Link>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
