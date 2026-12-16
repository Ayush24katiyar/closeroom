import {
  Table,
  TableContainer,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui/table";

interface ComparisonRow {
  label: string;
  closeRoom: string;
  contentSnare: string;
  taxDome: string;
  financialCents: string;
}

const rows: ComparisonRow[] = [
  {
    label: "Best fit",
    closeRoom:
      "1–5 person bookkeeping and tax firms that want document collection and close visibility without a full practice suite.",
    contentSnare:
      "Teams that mainly need to collect information and documents from clients through structured requests.",
    taxDome:
      "Firms looking for an all-in-one practice-management suite (CRM, workflow, billing and more).",
    financialCents:
      "Firms that want workflow and project management, with a lower-cost solo entry plan and higher tiers.",
  },
  {
    label: "Starting price (publicly listed)",
    closeRoom: "$29/mo flat (Starter); $49/mo (Studio)",
    contentSnare: "From roughly $43/mo at time of writing",
    taxDome: "Quote-based; priced as an all-in-one suite",
    financialCents: "Solo plan from roughly $19/mo; higher tiers above it",
  },
  {
    label: "Unlimited clients & requests",
    closeRoom: "Yes, on every plan",
    contentSnare: "Varies by plan",
    taxDome: "Varies by plan",
    financialCents: "Varies by plan",
  },
  {
    label: "Close-blocking dashboard",
    closeRoom: "Yes — built around what’s blocking close",
    contentSnare: "Not highlighted in public materials",
    taxDome: "Not highlighted in public materials",
    financialCents: "Not highlighted in public materials",
  },
  {
    label: "Magic-link uploads (no client login)",
    closeRoom: "Yes",
    contentSnare: "Yes — clients complete requests through a link",
    taxDome: "Client portal included",
    financialCents: "Client portal included",
  },
  {
    label: "Audit trail",
    closeRoom:
      "Yes — sends, reminders, uploads, approvals and change requests",
    contentSnare: "Varies",
    taxDome: "Varies",
    financialCents: "Varies",
  },
  {
    label: "Setup",
    closeRoom: "Self-serve templates and requests",
    contentSnare: "Templates and requests",
    taxDome: "Suite-wide onboarding and setup",
    financialCents: "Templates and workflow setup",
  },
];

/**
 * Small-firm comparison for /alternatives. Horizontally scrollable on mobile
 * via TableContainer.
 */
export function ComparisonTable() {
  return (
    <TableContainer className="rounded-2xl border border-ink-100 bg-surface shadow-card">
      <Table className="min-w-[860px]">
        <caption className="sr-only">
          Comparison of CloseRoom, Content Snare, TaxDome and Financial Cents
          for small bookkeeping firms, based on publicly listed pricing and
          materials as of December 2026.
        </caption>
        <THead>
          <TR className="hover:bg-transparent">
            <TH scope="col" className="w-44">
              <span className="sr-only">Comparison criteria</span>
            </TH>
            <TH scope="col" className="bg-brand-50">
              <span className="text-brand-800">CloseRoom</span>
            </TH>
            <TH scope="col">Content Snare</TH>
            <TH scope="col">TaxDome</TH>
            <TH scope="col">Financial Cents</TH>
          </TR>
        </THead>
        <TBody>
          {rows.map((row) => (
            <TR key={row.label} className="hover:bg-transparent">
              <th
                scope="row"
                className="px-4 py-3 text-left align-middle text-sm font-medium text-ink-900"
              >
                {row.label}
              </th>
              <TD className="bg-brand-50/60">
                <span className="font-medium text-ink-900">{row.closeRoom}</span>
              </TD>
              <TD>{row.contentSnare}</TD>
              <TD>{row.taxDome}</TD>
              <TD>{row.financialCents}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </TableContainer>
  );
}
