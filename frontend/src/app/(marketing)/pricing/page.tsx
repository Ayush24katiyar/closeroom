import type { Metadata } from "next";
import { Faq, type FaqItem } from "@/components/marketing/faq";
import { MarketingPageHeader } from "@/components/marketing/marketing-page-header";
import { PricingCards } from "@/components/marketing/pricing-cards";
import { JsonLd } from "@/components/seo/json-ld";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  breadcrumbSchema,
  faqPageSchema,
  softwareApplicationSchema,
} from "@/lib/seo/schema";

export const metadata: Metadata = buildPageMetadata({
  title: "Pricing: Flat $29/mo for Small Bookkeeping Firms",
  description:
    "Simple flat pricing for bookkeeping firms: $29/mo Starter or $49/mo Studio. Unlimited clients, unlimited document requests, no per-client fees.",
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
      "There is no free trial. Create a firm account to get started: $29/mo for Starter or $49/mo for Studio, per firm, with no per-client pricing. Prices are in USD.",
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
        <MarketingPageHeader
          kicker="Pricing"
          title="Simple, flat pricing for small bookkeeping firms"
        >
          <p>
            No per-client fees and no tiers based on how many clients you serve.
            Every plan includes unlimited clients and unlimited document
            requests, so your bill stays the same as your firm grows.
          </p>
        </MarketingPageHeader>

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
