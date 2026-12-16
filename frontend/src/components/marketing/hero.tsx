import { CtaLink } from "@/components/marketing/cta-link";
import { Badge } from "@/components/ui/badge";
import { IconArrowRight, IconCheck } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

type StatusTone = "danger" | "warning" | "info";

interface BlockerRow {
  client: string;
  detail: string;
  status: string;
  tone: StatusTone;
  progress: number;
  received: string;
}

const statTiles: { label: string; value: string; tone: StatusTone }[] = [
  { label: "Blocking close", value: "4", tone: "danger" },
  { label: "Pending with clients", value: "12", tone: "warning" },
  { label: "Awaiting review", value: "5", tone: "info" },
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

const toneText: Record<StatusTone, string> = {
  danger: "text-danger",
  warning: "text-warning",
  info: "text-info",
};

const statusChip: Record<StatusTone, string> = {
  danger: "border-danger/20 bg-danger-soft text-danger",
  warning: "border-warning/25 bg-warning-soft text-warning",
  info: "border-info/20 bg-info-soft text-info",
};

/** Hero with a pure HTML/CSS product preview — no images, no fake customers. */
export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-40 h-[30rem] w-[30rem] rounded-full bg-brand-100/70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-48 -left-48 h-96 w-96 rounded-full bg-accent-100/60 blur-3xl"
      />

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-6 pt-14 pb-16 sm:pt-20 sm:pb-24 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <div>
          <Badge tone="brand" className="px-3 py-1 text-xs">
            Client document portal for bookkeeping firms
          </Badge>
          <h1 className="mt-6 font-display text-4xl leading-[1.08] font-semibold tracking-tight text-ink-950 sm:text-5xl lg:text-[3.4rem]">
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
              Start free
              <IconArrowRight className="h-4 w-4" />
            </CtaLink>
            <CtaLink href="#how-it-works" variant="outline" size="lg">
              See how it works
            </CtaLink>
          </div>

          <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-500">
            <IconCheck className="h-4 w-4 shrink-0 text-brand-600" />
            <span>Flat pricing from $29/mo</span>
            <span aria-hidden="true" className="text-ink-300">
              ·
            </span>
            <span>Unlimited clients and requests</span>
          </p>
        </div>

        <div className="relative isolate">
          <div
            aria-hidden="true"
            className="absolute -inset-3 -z-10 rounded-[2rem] bg-linear-to-br from-brand-100/80 via-surface to-accent-100/70"
          />

          <div
            role="img"
            aria-label="Illustrative CloseRoom dashboard preview: four clients blocking close, including overdue requests with missing documents and upload progress."
            className="overflow-hidden rounded-2xl border border-ink-100 bg-surface shadow-card"
          >
            <div className="flex items-center gap-2 border-b border-ink-100 bg-paper px-4 py-3">
              <span aria-hidden="true" className="flex gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-ink-200" />
                <span className="h-2.5 w-2.5 rounded-full bg-ink-200" />
                <span className="h-2.5 w-2.5 rounded-full bg-accent-300" />
              </span>
              <span className="mx-auto rounded-md border border-ink-100 bg-surface px-3 py-0.5 text-[11px] text-ink-400">
                closeroom.app/dashboard
              </span>
              <span aria-hidden="true" className="w-9" />
            </div>

            <div className="bg-paper/70 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink-950">
                  Blockers this close
                </p>
                <span className="rounded-full border border-ink-200 bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink-500">
                  March close
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {statTiles.map((tile) => (
                  <div
                    key={tile.label}
                    className="rounded-xl border border-ink-100 bg-surface p-3"
                  >
                    <p
                      className={cn(
                        "font-display text-2xl leading-none font-semibold",
                        toneText[tile.tone],
                      )}
                    >
                      {tile.value}
                    </p>
                    <p className="mt-1.5 text-[11px] leading-tight text-ink-500">
                      {tile.label}
                    </p>
                  </div>
                ))}
              </div>

              <ul className="mt-3 space-y-2">
                {blockers.map((row) => (
                  <li
                    key={row.client}
                    className="rounded-xl border border-ink-100 bg-surface p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink-950">
                          {row.client}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-ink-500">
                          {row.detail}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap",
                          statusChip[row.tone],
                        )}
                      >
                        {row.status}
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            row.progress === 100 ? "bg-success" : "bg-brand-600",
                          )}
                          style={{ width: `${row.progress}%` }}
                        />
                      </div>
                      <span className="w-[4.75rem] shrink-0 text-right text-[10px] text-ink-500">
                        {row.received}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="mt-4 text-center text-xs text-ink-500">
            Illustrative preview with sample client names.
          </p>
        </div>
      </div>
    </section>
  );
}
