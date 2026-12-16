import { CtaLink } from "@/components/marketing/cta-link";
import { IconArrowRight, IconCheck } from "@/components/ui/icons";
import { ProgressBar } from "@/components/ui/progress";
import { StatusLabel } from "@/components/ui/status";

type RowTone = "danger" | "warning" | "info";

interface BlockerRow {
  client: string;
  detail: string;
  status: string;
  tone: RowTone;
  progress: number;
  received: string;
}

const totals: { label: string; value: string }[] = [
  { label: "Blocking close", value: "4" },
  { label: "Pending with clients", value: "12" },
  { label: "Awaiting review", value: "5" },
];

const blockers: BlockerRow[] = [
  {
    client: "Harbor Cafe LLC",
    detail: "Bank statements · 2 missing",
    status: "Overdue 3d",
    tone: "danger",
    progress: 40,
    received: "2 of 5 received",
  },
  {
    client: "Northside Dental",
    detail: "Payroll report · 1 missing",
    status: "Due in 2d",
    tone: "warning",
    progress: 67,
    received: "4 of 6 received",
  },
  {
    client: "Juniper Yoga Studio",
    detail: "POS report, receipts · 3 missing",
    status: "Overdue 1d",
    tone: "danger",
    progress: 25,
    received: "1 of 4 received",
  },
  {
    client: "Cedar Ridge Contracting",
    detail: "All items submitted · ready for review",
    status: "In review",
    tone: "info",
    progress: 100,
    received: "4 of 4 received",
  },
];

/** Hero with a pure HTML/CSS product preview — no images, no fake customers. */
export function Hero() {
  return (
    <section>
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 py-14 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
        <div>
          <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
            Client document portal for bookkeeping firms
          </p>
          <h1 className="mt-5 text-4xl leading-[1.08] font-semibold tracking-[-0.02em] text-ink-950 sm:text-5xl lg:text-[3.3rem]">
            Stop chasing clients for{" "}
            <span className="text-brand-700">documents.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-600">
            CloseRoom gives bookkeeping firms one magic link to send, automated
            reminders, and a dashboard that shows exactly which client is
            holding up close — so you can finish the work instead of following
            up.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <CtaLink href="/register" size="lg">
              Get started
              <IconArrowRight className="h-4 w-4" />
            </CtaLink>
            <CtaLink href="#how-it-works" variant="outline" size="lg">
              See how it works
            </CtaLink>
          </div>

          <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-600">
            <li className="flex items-center gap-2">
              <IconCheck className="h-3.5 w-3.5 shrink-0 text-brand-600" />
              Flat pricing from $29/mo
            </li>
            <li className="flex items-center gap-2">
              <IconCheck className="h-3.5 w-3.5 shrink-0 text-brand-600" />
              Unlimited clients and requests
            </li>
          </ul>
        </div>

        <div>
          <div
            role="img"
            aria-label="Illustrative CloseRoom dashboard preview: four clients blocking close, including overdue requests with missing documents and upload progress."
            className="overflow-hidden rounded-lg border border-ink-200 bg-surface"
          >
            <div className="flex items-baseline justify-between gap-3 border-b border-ink-200 px-5 py-3.5">
              <p className="text-sm font-semibold text-ink-950">
                Who is blocking close
              </p>
              <span className="font-mono text-[11px] text-ink-500">
                Sample · March close
              </span>
            </div>

            <div className="grid grid-cols-3 divide-x divide-ink-100 border-b border-ink-200">
              {totals.map((total) => (
                <div key={total.label} className="px-4 py-3 sm:px-5">
                  <p className="text-2xl leading-none font-semibold tracking-tight text-ink-950 tabular-nums">
                    {total.value}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-tight text-ink-500">
                    {total.label}
                  </p>
                </div>
              ))}
            </div>

            <ul className="divide-y divide-ink-100">
              {blockers.map((row) => (
                <li key={row.client} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-950">
                        {row.client}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-ink-500">
                        {row.detail}
                      </p>
                    </div>
                    <StatusLabel tone={row.tone} className="shrink-0 text-xs">
                      {row.status}
                    </StatusLabel>
                  </div>
                  <div className="mt-2.5 flex items-center gap-3">
                    <ProgressBar
                      value={row.progress}
                      tone={row.progress === 100 ? "success" : "brand"}
                      size="sm"
                      className="flex-1"
                      label={`${row.client} upload progress`}
                    />
                    <span className="w-[6.5rem] shrink-0 text-right font-mono text-[11px] text-ink-500 tabular-nums">
                      {row.received}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-3 text-xs text-ink-500">
            Illustrative preview with sample client names.
          </p>
        </div>
      </div>
    </section>
  );
}
