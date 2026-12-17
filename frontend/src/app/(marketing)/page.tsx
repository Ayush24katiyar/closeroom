import type { Metadata } from "next";
import Link from "next/link";
import { BeforeAfter } from "@/components/marketing/before-after";
import { CtaBand } from "@/components/marketing/cta-band";
import { Faq, type FaqItem } from "@/components/marketing/faq";
import { FeatureGrid } from "@/components/marketing/feature-grid";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { PricingCards } from "@/components/marketing/pricing-cards";
import { ScenarioPicker } from "@/components/marketing/scenario-picker";
import { JsonLd } from "@/components/seo/json-ld";
import { IconArrowRight, IconCheck } from "@/components/ui/icons";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { faqPageSchema, softwareApplicationSchema } from "@/lib/seo/schema";

export const metadata: Metadata = buildPageMetadata({
  title: "CloseRoom — Client Document Portal for Bookkeepers",
  description:
    "CloseRoom is the client document portal for bookkeeping firms. Collect documents through secure magic links, automate reminders and see what’s blocking close.",
  path: "/",
  absoluteTitle: true,
});

const homeFaqs: FaqItem[] = [
  {
    question: "How much does CloseRoom cost?",
    answer:
      "Start by creating a firm account. Pricing is flat per firm — $29/mo for Starter or $49/mo for Studio — with unlimited clients and unlimited document requests on both plans. There are no per-client fees.",
  },
  {
    question: "Do my clients need an account to upload documents?",
    answer:
      "No. Each request is sent as a secure magic link. Clients open it in any browser on a phone, tablet or desktop and upload files — no sign-up, password or app required. Links expire, so access isn’t permanent.",
  },
  {
    question: "What file types and sizes can clients upload?",
    answer:
      "Clients can upload PDF, PNG, JPG, JPEG, WEBP, CSV, XLSX, DOCX and TXT files, up to 20 MB per file.",
  },
  {
    question: "Does CloseRoom replace my tax or accounting software?",
    answer:
      "No, and it isn’t meant to. CloseRoom is a standalone client-document portal that sits alongside the tools you already use. It handles collecting documents, reminding clients and showing what’s blocking close. It doesn’t do bookkeeping, payroll, tax filing, invoicing or e-signatures.",
  },
  {
    question: "Is my firm’s data isolated and secure?",
    answer:
      "Yes. Each firm’s clients, requests and files are scoped to its own account. Passwords are hashed, session cookies are httpOnly, magic-link tokens expire, and uploaded files are served through authenticated routes rather than public URLs. Every meaningful action is recorded in the audit log.",
  },
  {
    question: "Can I change my checklist templates?",
    answer:
      "Yes. Build templates from your own list of requested documents, edit them whenever your process changes, and reuse them for any client. You can also adjust items on an individual request when an engagement needs something different.",
  },
];

const doesList = [
  "Collect documents through one secure link per request",
  "Send automatic reminders before and after the due date",
  "Show which client and which items are blocking close",
  "Record approvals, change requests and uploads in an audit log",
];

const doesntList = [
  "Bookkeeping or accounting",
  "Tax filing or payroll",
  "Invoicing or e-signatures",
  "AI gimmicks",
];

function SmallFirmsBand() {
  return (
    <section
      aria-labelledby="small-firms-heading"
      className="bg-ink-950 text-paper"
    >
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-16 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div>
          <p className="font-mono text-[11px] tracking-wide text-ink-400 uppercase">
            Built for small firms
          </p>
          <h2
            id="small-firms-heading"
            className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-paper sm:text-4xl"
          >
            Built for teams of one to five, not a whole back office.
          </h2>
          <p className="mt-5 text-base leading-relaxed text-ink-300">
            You don’t need a ten-module practice suite to collect bank
            statements. CloseRoom does the document chase and shows you what’s
            blocking close, so you can spend your time on the work clients pay
            for.
          </p>
        </div>

        <div className="grid gap-8 sm:grid-cols-2 lg:gap-10">
          <div>
            <p className="font-mono text-[11px] tracking-[0.14em] text-accent-300 uppercase">
              [ What CloseRoom does ]
            </p>
            <ul className="mt-4 space-y-3">
              {doesList.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                  <span className="text-sm leading-relaxed text-ink-200">
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-mono text-[11px] tracking-[0.14em] text-ink-400 uppercase">
              [ What it doesn’t do ]
            </p>
            <ul className="mt-4 space-y-3">
              {doesntList.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 font-mono text-xs text-ink-500"
                  >
                    —
                  </span>
                  <span className="text-sm leading-relaxed text-ink-300">
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function PricingTeaser() {
  return (
    <section
      aria-labelledby="pricing-teaser-heading"
      className="border-y border-ink-200 bg-surface"
    >
      <div className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-20">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
            Pricing
          </p>
          <h2
            id="pricing-teaser-heading"
            className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink-950 sm:text-4xl"
          >
            Flat pricing that fits a small firm.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-600">
            Unlimited clients and unlimited requests on every plan. No per-client
            fees.
          </p>
        </div>

        <div className="mt-12">
          <PricingCards />
        </div>

        <p className="mt-6">
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 transition-colors duration-150 hover:text-brand-800"
          >
            See full pricing details
            <IconArrowRight className="h-4 w-4" />
          </Link>
        </p>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <main id="main-content" className="flex-1">
        <Hero />
        <HowItWorks />
        <BeforeAfter />
        <ScenarioPicker />
        <FeatureGrid />
        <SmallFirmsBand />
        <PricingTeaser />
        <Faq
          items={homeFaqs}
          id="home-faq"
          eyebrow="FAQ"
          heading="Questions before you send your first request?"
          intro="Straight answers about pricing, clients, files and what CloseRoom does — and doesn’t — do."
        />
        <CtaBand />
      </main>
      <JsonLd data={softwareApplicationSchema()} />
      <JsonLd data={faqPageSchema(homeFaqs)} />
    </>
  );
}
