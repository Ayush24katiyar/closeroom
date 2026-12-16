import type { Metadata } from "next";
import { ComparisonTable } from "@/components/marketing/comparison-table";
import { CtaBand } from "@/components/marketing/cta-band";
import { Faq, type FaqItem } from "@/components/marketing/faq";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { IconExternal } from "@/components/ui/icons";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { breadcrumbSchema, faqPageSchema } from "@/lib/seo/schema";

export const metadata: Metadata = buildPageMetadata({
  title: "CloseRoom vs. Content Snare, TaxDome & Financial Cents",
  description:
    "Comparing client document tools for small bookkeeping firms? See how CloseRoom compares with Content Snare, TaxDome and Financial Cents on price and focus.",
  path: "/alternatives",
});

const breadcrumbs = [
  { name: "Home", path: "/" },
  { name: "Alternatives", path: "/alternatives" },
];

interface Competitor {
  id: string;
  name: string;
  url: string;
  heading: string;
  paragraphs: string[];
}

const competitors: Competitor[] = [
  {
    id: "content-snare",
    name: "Content Snare",
    url: "https://contentsnare.com",
    heading: "If you’re comparing CloseRoom with Content Snare",
    paragraphs: [
      "Content Snare is an established client document collection tool, and if your firm mainly needs to gather information and files through structured requests, it’s a reasonable option to evaluate. Publicly listed pricing starts from roughly $43/mo at time of writing, with features varying by plan.",
      "CloseRoom is built around the same core idea — one link, a clear checklist, automated reminders — with flat pricing of $29/mo or $49/mo per firm, unlimited clients and requests, and a dashboard organised around what’s blocking close. If document collection is your main bottleneck and you want a close-blocking view included at a flat price, CloseRoom is worth a look.",
    ],
  },
  {
    id: "taxdome",
    name: "TaxDome",
    url: "https://www.taxdome.com",
    heading: "If you’re comparing CloseRoom with TaxDome",
    paragraphs: [
      "TaxDome is an all-in-one practice-management suite covering CRM, workflow, billing, a client portal and more. Firms that want to consolidate their entire back office into one platform often choose it, and it can be a good fit if you’re replacing several tools at once.",
      "Pricing is quote-based rather than listed, and some firms have reported increases, so get a current quote and check what’s included before you compare. The breadth of a full suite is also more than a small firm needs if document collection is the real bottleneck. CloseRoom stays deliberately narrow — templates, magic-link uploads, reminders, a close-blocking dashboard and an audit log — at a flat price from $29/mo. If you’re looking for a TaxDome alternative for small firms that focuses on client documents, that’s the gap CloseRoom is designed to fill.",
    ],
  },
  {
    id: "financial-cents",
    name: "Financial Cents",
    url: "https://www.financial-cents.com",
    heading: "If you’re comparing CloseRoom with Financial Cents",
    paragraphs: [
      "Financial Cents is a practice-management platform with workflow, task and client-portal features. It has a low-cost solo plan (roughly $19/mo at time of writing) plus higher tiers as your team grows, which makes it attractive if you also need workflow management and capacity planning.",
      "If your main headache is getting statements, receipts and payroll reports in from clients, CloseRoom focuses on that single workflow: a reusable checklist template, one magic link per client, automatic reminders, review with change requests and a dashboard that shows what’s blocking close. You can keep Financial Cents or another practice tool for the rest of your operations and use CloseRoom purely for document collection.",
    ],
  },
];

const alternativesFaqs: FaqItem[] = [
  {
    question: "Is CloseRoom a full practice-management suite?",
    answer:
      "No. CloseRoom is a focused client-document portal. It handles checklist templates, magic-link uploads, reminders, review, a close-blocking dashboard and an audit log. It doesn’t do bookkeeping, tax filing, invoicing, billing, e-signatures or workflow management for the rest of your practice.",
  },
  {
    question: "Why is CloseRoom priced lower than some alternatives?",
    answer:
      "CloseRoom does one job instead of bundling a full suite, so there’s less to build, maintain and support. Both plans are flat per firm — $29/mo for Starter and $49/mo for Studio — with unlimited clients and requests.",
  },
  {
    question: "Can I use CloseRoom alongside TaxDome, Financial Cents or another practice tool?",
    answer:
      "Yes. CloseRoom is standalone, so you can keep your existing practice-management or tax software and use CloseRoom purely for collecting client documents and tracking what’s blocking close.",
  },
  {
    question: "The comparison looks different from the vendor’s website. What should I trust?",
    answer:
      "The vendor’s website. Pricing and features change often; this table reflects publicly listed pricing and materials as of December 2026 and is a starting point, not the final word. Check each vendor’s current pricing before you decide.",
  },
];

const sourceLinkStyles =
  "rounded-sm font-medium text-brand-700 underline decoration-brand-300 underline-offset-2 transition-colors hover:text-brand-800 hover:decoration-brand-600";

export default function AlternativesPage() {
  return (
    <>
      <main id="main-content" className="flex-1">
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 right-[-8rem] h-96 w-96 rounded-full bg-brand-100/60 blur-3xl"
          />
          <div className="relative mx-auto w-full max-w-6xl px-6 pt-14 pb-10 sm:pt-20 sm:pb-12">
            <div className="max-w-3xl">
              <Badge tone="brand" className="px-3 py-1 text-xs">
                Alternatives
              </Badge>
              <h1 className="mt-6 text-3xl leading-[1.12] font-semibold tracking-tight text-ink-950 sm:text-4xl lg:text-[2.9rem]">
                CloseRoom vs. Content Snare, TaxDome and Financial Cents
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-ink-600">
                If you run a one-to-five person bookkeeping or tax firm,
                full practice-management platforms can feel like more software
                than you need. Here’s a fair look at how CloseRoom compares
                with three tools small firms often consider — and when a
                different option may suit you better.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-ink-500">
                Competitor pricing and features change often. The figures below
                come from publicly listed pricing and materials as of December
                2026; always confirm current details with the vendor before
                deciding.
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="comparison-heading"
          className="mx-auto w-full max-w-6xl px-6 pb-6"
        >
          <h2
            id="comparison-heading"
            className="text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl"
          >
            A fair comparison at a glance
          </h2>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-600">
            We’ve kept this to what matters most to a small firm choosing a
            client-document workflow: price, limits, how clients upload and
            whether there’s a view built around what’s blocking close.
          </p>

          <div className="mt-8">
            <ComparisonTable />
          </div>

          <p className="mt-4 text-sm leading-relaxed text-ink-500">
            Sources: official vendor websites —{" "}
            <a
              href="https://contentsnare.com"
              target="_blank"
              rel="noopener noreferrer"
              className={sourceLinkStyles}
            >
              Content Snare
            </a>
            ,{" "}
            <a
              href="https://www.taxdome.com"
              target="_blank"
              rel="noopener noreferrer"
              className={sourceLinkStyles}
            >
              TaxDome
            </a>{" "}
            and{" "}
            <a
              href="https://www.financial-cents.com"
              target="_blank"
              rel="noopener noreferrer"
              className={sourceLinkStyles}
            >
              Financial Cents
            </a>{" "}
            — as of December 2026. “Not highlighted in public materials” means
            we couldn’t find the capability featured on the vendor’s public
            pages; it doesn’t mean it’s absent.
          </p>
        </section>

        <div className="mx-auto w-full max-w-6xl px-6 py-10 sm:py-12">
          {competitors.map((competitor) => (
            <section
              key={competitor.id}
              id={competitor.id}
              aria-labelledby={`${competitor.id}-heading`}
              className="border-t border-ink-100 py-10 first:border-t-0 first:pt-0 sm:py-12"
            >
              <div className="grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
                <div>
                  <p className="text-xs font-semibold tracking-[0.18em] text-brand-700 uppercase">
                    Compare
                  </p>
                  <h2
                    id={`${competitor.id}-heading`}
                    className="mt-3 text-2xl leading-snug font-semibold tracking-tight text-ink-950 sm:text-[1.7rem]"
                  >
                    {competitor.heading}
                  </h2>
                </div>
                <div>
                  <div className="space-y-4 text-base leading-relaxed text-ink-600">
                    {competitor.paragraphs.map((paragraph) => (
                      <p key={paragraph.slice(0, 48)}>{paragraph}</p>
                    ))}
                  </div>
                  <a
                    href={competitor.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-brand-700 underline decoration-brand-300 underline-offset-4 transition-colors hover:text-brand-800 hover:decoration-brand-600"
                  >
                    Visit the official {competitor.name} site
                    <IconExternal className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </section>
          ))}
        </div>

        <Faq
          items={alternativesFaqs}
          id="alternatives-faq"
          eyebrow="FAQ"
          heading="Common questions about switching"
          intro="What CloseRoom is, what it isn’t, and how to read this comparison."
        />

        <CtaBand />
      </main>
      <JsonLd data={faqPageSchema(alternativesFaqs)} />
      <JsonLd data={breadcrumbSchema(breadcrumbs)} />
    </>
  );
}
