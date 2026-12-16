import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand } from "@/components/marketing/cta-band";
import { Faq, type FaqItem } from "@/components/marketing/faq";
import { FeatureGrid } from "@/components/marketing/feature-grid";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { PricingCards } from "@/components/marketing/pricing-cards";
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
      "Start by creating a firm account. Pricing is flat per firm — $29/mo for Starter or $49/mo for Studio — with unlimited clients and unlimited document requests on both plans. There are no per-client fees, and founding pricing is available for early firms.",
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

const outcomes = [
  {
    title: "Send one link instead of hunting through email threads",
    description:
      "Every request lists exactly what the client owes, with clear labels and a single due date.",
  },
  {
    title: "See which client is holding up close",
    description:
      "The dashboard puts blockers, missing items and overdue days in one place — no spreadsheet round-up required.",
  },
  {
    title: "Keep a record of every send, upload and approval",
    description:
      "The audit log captures who did what and when, so you’re not relying on memory.",
  },
  {
    title: "No AI gimmicks and no per-client fees",
    description:
      "A focused portal with flat pricing from $29/mo, unlimited clients and unlimited requests on every plan.",
  },
];

function SmallFirmsBand() {
  return (
    <section aria-labelledby="small-firms-heading" className="bg-ink-950 text-paper">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-16 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-brand-300 uppercase">
            Built for small firms
          </p>
          <h2
            id="small-firms-heading"
            className="mt-3 text-3xl font-semibold tracking-tight text-paper sm:text-4xl"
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

        <ul className="space-y-6">
          {outcomes.map((outcome) => (
            <li
              key={outcome.title}
              className="flex items-start gap-4 border-b border-ink-800 pb-6 last:border-b-0 last:pb-0"
            >
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                <IconCheck className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-base font-semibold tracking-tight text-paper">
                  {outcome.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-300">
                  {outcome.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function PricingTeaser() {
  return (
    <section
      aria-labelledby="pricing-teaser-heading"
      className="border-y border-ink-100 bg-surface"
    >
      <div className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-[0.18em] text-brand-700 uppercase">
            Pricing
          </p>
          <h2
            id="pricing-teaser-heading"
            className="mt-3 text-3xl font-semibold tracking-tight text-ink-950 sm:text-4xl"
          >
            Flat pricing that fits a small firm.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-600">
            Unlimited clients and unlimited requests on every plan. No per-client
            fees, and founding pricing for early firms.
          </p>
        </div>

        <div className="mt-12">
          <PricingCards />
        </div>

        <p className="mt-4 text-center">
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-brand-700 underline decoration-brand-300 underline-offset-4 transition-colors hover:text-brand-800 hover:decoration-brand-600"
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
