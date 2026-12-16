import type { Metadata } from "next";
import { CtaBand } from "@/components/marketing/cta-band";
import { FeatureDetails } from "@/components/marketing/feature-details";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { MarketingPageHeader } from "@/components/marketing/marketing-page-header";
import { JsonLd } from "@/components/seo/json-ld";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { breadcrumbSchema } from "@/lib/seo/schema";

export const metadata: Metadata = buildPageMetadata({
  title: "Features: Collect Client Documents Without Chasing",
  description:
    "Reusable checklist templates, magic-link client uploads, automated reminders, a close-blocking dashboard, review workflow and an audit log in one portal.",
  path: "/features",
});

const breadcrumbs = [
  { name: "Home", path: "/" },
  { name: "Features", path: "/features" },
];

export default function FeaturesPage() {
  return (
    <>
      <main id="main-content" className="flex-1">
        <MarketingPageHeader
          kicker="Features"
          title="Everything you need to collect client documents"
        >
          <p>
            CloseRoom is a client document portal built around one job: getting
            the right files from your clients with as little chasing as
            possible — and showing you exactly what’s blocking close.
          </p>
          <p className="text-sm text-ink-500 sm:text-sm">
            No AI features, no bank feeds, no bloated practice suite — just the
            workflow between “please send your statements” and “approved.”
          </p>
        </MarketingPageHeader>

        <FeatureDetails />
        <HowItWorks />
        <CtaBand />
      </main>
      <JsonLd data={breadcrumbSchema(breadcrumbs)} />
    </>
  );
}
