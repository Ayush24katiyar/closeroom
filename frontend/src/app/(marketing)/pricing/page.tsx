import type { Metadata } from "next";
import { Faq, type FaqItem } from "@/components/marketing/faq";
import { PricingCards } from "@/components/marketing/pricing-cards";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  breadcrumbSchema,
  faqPageSchema,
  softwareApplicationSchema,
} from "@/lib/seo/schema";

export const metadata: Metadata = buildPageMetadata({
  title: "Pricing: Flat $29/mo for Small Bookkeeping Firms",
  description:
    "Simple flat pricing for bookkeeping firms: $29/mo Starter or $49/mo Studio. Unlimited clients, unlimited document requests, no per-client fees, cancel anytime.",
  path: "/pricing",
});

const breadcrumbs = [
  { name: "Home", path: "/" },
  { name: "Pricing", path: "/pricing" },
];

const pricingFaqs: FaqItem[] = [
  {
    question: "Are there per-client fees?",
    answer:
      "No. Both plans are flat monthly prices per firm, and every plan includes unlimited clients and unlimited document requests. Adding a client never changes your bill.",
  },
  {
    question: "Is there a free trial, and how much does CloseRoom cost?",
    answer:
      "Create an account to get started. Plans are $29/mo for Starter or $49/mo for Studio, per firm, with no per-client pricing. Prices are in USD, and founding pricing is available for early firms.",
  },
  {
    question: "What counts as a client or a request?",
    answer:
      "Nothing you need to count. Both plans include unlimited clients and unlimited document requests, so you can onboard as many clients and send as many requests as your firm needs.",
  },
  {
    question: "Can I switch plans later?",
    answer:
      "Yes. You can start on Starter and move to Studio whenever you want priority email support and guided onboarding with template setup.",
  },
  {
    question: "Do my clients pay anything?",
    answer:
      "No. Clients never pay and never need an account. They simply open the magic link you send and upload their documents.",
  },
];

export default function PricingPage() {
  return (
    <>
      <main id="main-content" className="flex-1">
        <section className="relative overflow-hidden border-b border-ink-100">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[36rem] -translate-x-1/2 rounded-full bg-brand-100/60 blur-3xl"
          />
          <div className="relative mx-auto w-full max-w-6xl px-6 pt-14 pb-12 text-center sm:pt-20 sm:pb-14">
            <Badge tone="brand" className="px-3 py-1 text-xs">
              Pricing
            </Badge>
            <h1 className="mx-auto mt-6 max-w-3xl text-4xl leading-[1.1] font-semibold tracking-tight text-ink-950 sm:text-5xl">
              Simple, flat pricing for small bookkeeping firms
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-ink-600">
              No per-client fees and no tiers based on how many clients you
              serve. Every plan includes unlimited clients and unlimited
              document requests, so your bill stays the same as your firm
              grows.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="plans-heading"
          className="mx-auto w-full max-w-6xl px-6 py-14 sm:py-16"
        >
          <h2 id="plans-heading" className="sr-only">
            Choose a plan
          </h2>
          <PricingCards />
        </section>

        <Faq
          items={pricingFaqs}
          id="pricing-faq"
          eyebrow="Pricing FAQ"
          heading="Pricing questions, answered"
          intro="What’s included, what isn’t, and what your clients pay (nothing)."
        />
      </main>
      <JsonLd data={softwareApplicationSchema()} />
      <JsonLd data={faqPageSchema(pricingFaqs)} />
      <JsonLd data={breadcrumbSchema(breadcrumbs)} />
    </>
  );
}
