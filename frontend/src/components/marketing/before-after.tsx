import { ProgressBar } from "@/components/ui/progress";
import { StatusLabel } from "@/components/ui/status";
import type { StatusTone } from "@/components/ui/status";

const emailMessages = [
  {
    meta: "You · Mon",
    body: "Quick reminder to send over your March statements.",
  },
  {
    meta: "Client · Tue",
    body: "Sorry — which ones did you need again?",
  },
  {
    meta: "You · Fri",
    body: "Following up on the payroll summary and POS report.",
  },
];

const sheetRows = [
  { client: "Harbor Cafe LLC", document: "Bank statements", status: "Pending" },
  { client: "Harbor Cafe LLC", document: "Payroll summary", status: "Pending" },
  { client: "Northside Dental", document: "Sales invoices", status: "Pending" },
];

const requestItems: Array<{
  name: string;
  tone: StatusTone;
  status: string;
}> = [
  { name: "Bank statements (Feb)", tone: "success", status: "Approved" },
  {
    name: "Payroll summary",
    tone: "info",
    status: "Uploaded — awaiting review",
  },
  { name: "Sales invoices", tone: "neutral", status: "Waiting for you" },
  { name: "POS report", tone: "warning", status: "Changes requested" },
];

export function BeforeAfter() {
  return (
    <section aria-labelledby="before-after-heading">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-20">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
            The difference
          </p>
          <h2
            id="before-after-heading"
            className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink-950 sm:text-4xl"
          >
            Two ways to run a monthly close.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-600">
            One is scattered across inboxes and a spreadsheet you update by
            hand. The other is a single link your client can finish in one
            sitting.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2 lg:items-start lg:gap-8">
          <div className="rounded-xl border border-ink-200 bg-ink-50/60 p-5 sm:p-6">
            <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
              Before
            </p>
            <h3 className="mt-2 text-lg font-semibold tracking-tight text-ink-950">
              Email thread + spreadsheet
            </h3>

            <div className="mt-5 overflow-hidden rounded-lg border border-ink-200 bg-surface">
              <div className="border-b border-ink-200 px-3.5 py-2 text-xs font-medium text-ink-600">
                Inbox · Subject: March documents
              </div>
              {emailMessages.map((message) => (
                <div
                  key={message.meta}
                  className="border-b border-ink-100 px-3.5 py-2.5 last:border-b-0"
                >
                  <p className="font-mono text-[11px] text-ink-500">
                    {message.meta}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-700">
                    {message.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-3 overflow-hidden rounded-lg border border-ink-200 bg-surface">
              <div className="grid grid-cols-[1.05fr_1.25fr_0.7fr] gap-2 bg-ink-50 px-3.5 py-2 text-[11px] font-medium text-ink-500">
                <span className="truncate">Client</span>
                <span className="truncate">Document</span>
                <span className="truncate">Status</span>
              </div>
              {sheetRows.map((row) => (
                <div
                  key={`${row.client}-${row.document}`}
                  className="grid grid-cols-[1.05fr_1.25fr_0.7fr] gap-2 border-t border-ink-100 px-3.5 py-2 text-xs"
                >
                  <span className="truncate">{row.client}</span>
                  <span className="truncate">{row.document}</span>
                  <span className="truncate">{row.status}</span>
                </div>
              ))}
            </div>

            <p className="mt-4 text-xs leading-relaxed text-ink-600">
              Every status lives in your head until you paste it into the sheet.
            </p>
          </div>

          <div className="rounded-xl border border-brand-200 bg-surface p-5 shadow-card sm:p-6">
            <p className="font-mono text-[11px] tracking-wide text-brand-700 uppercase">
              After · Client view
            </p>
            <h3 className="mt-2 text-lg font-semibold tracking-tight text-ink-950">
              One CloseRoom portal
            </h3>

            <div className="mt-5 overflow-hidden rounded-lg border border-ink-200 bg-surface">
              <div className="flex items-center justify-between gap-3 border-b border-ink-200 px-3.5 py-2.5">
                <p className="truncate text-xs font-semibold text-ink-950">
                  Harbor Cafe LLC
                </p>
                <span className="font-mono text-[11px] text-ink-500">
                  Monthly close · March
                </span>
              </div>
              <div>
                {requestItems.map((item) => (
                  <div
                    key={item.name}
                    className="flex flex-col items-start gap-1.5 border-b border-ink-100 px-3.5 py-2.5 last:border-b-0 sm:flex-row sm:items-start sm:justify-between sm:gap-3"
                  >
                    <span className="text-xs font-medium text-ink-950">
                      {item.name}
                    </span>
                    <StatusLabel
                      tone={item.tone}
                      className="shrink-0 text-xs"
                    >
                      {item.status}
                    </StatusLabel>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-3 px-3.5 py-3">
                <ProgressBar
                  value={25}
                  tone="brand"
                  size="sm"
                  className="flex-1"
                  label="Harbor Cafe LLC upload progress"
                />
                <span className="shrink-0 font-mono text-[11px] text-ink-500 tabular-nums">
                  1 of 4 approved
                </span>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-ink-600">
              One link, automatic reminders, and a dashboard that shows which
              client is blocking close.
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs text-ink-500">
          Illustrative comparison with fictional client names and sample data.
        </p>
      </div>
    </section>
  );
}
