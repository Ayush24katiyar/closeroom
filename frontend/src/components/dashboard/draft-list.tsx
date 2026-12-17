import Link from "next/link";
import { IconArrowRight, IconEdit } from "@/components/ui/icons";
import type { DocumentRequest } from "@/lib/api/types";
import { formatDate } from "@/lib/utils";

export function DraftList({ drafts }: { drafts: DocumentRequest[] }) {
  if (drafts.length === 0) return null;

  const visible = drafts.slice(0, 4);

  return (
    <section
      aria-labelledby="drafts-heading"
      className="overflow-hidden rounded-xl border border-ink-200 bg-surface"
    >
      <div className="flex items-start justify-between gap-3 border-b border-ink-100 px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <h2
            id="drafts-heading"
            className="text-[15px] font-semibold tracking-tight text-ink-950"
          >
            Drafts to send
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-600">
            Not sent to the client yet.
          </p>
        </div>
        <span
          aria-hidden="true"
          className="flex h-7 min-w-[1.75rem] shrink-0 items-center justify-center rounded-md border border-ink-200 bg-ink-50 px-1.5 font-mono text-xs font-semibold text-ink-700 tabular-nums"
        >
          {drafts.length}
        </span>
      </div>

      <ul className="divide-y divide-ink-100">
        {visible.map((draft) => (
          <li key={draft.id}>
            <Link
              href={`/requests/${draft.id}`}
              className="group flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-ink-50/60 sm:px-5"
            >
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-ink-200 bg-paper text-ink-500"
              >
                <IconEdit className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[13.5px] font-medium text-ink-950">
                    {draft.title}
                  </span>
                  {draft.due_date ? (
                    <span className="shrink-0 font-mono text-[11px] text-ink-500 tabular-nums">
                      Due {formatDate(draft.due_date)}
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 block truncate text-xs text-ink-500">
                  {draft.client_name}
                  {draft.period_label ? ` · ${draft.period_label}` : ""}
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
    </section>
  );
}
