import type { Metadata } from "next";
import { CtaBand } from "@/components/marketing/cta-band";
import { FeatureDetails } from "@/components/marketing/feature-details";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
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
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 right-[-8rem] h-96 w-96 rounded-full bg-brand-100/60 blur-3xl"
          />
          <div className="relative mx-auto w-full max-w-6xl px-6 pt-14 pb-10 sm:pt-20 sm:pb-12">
            <div className="max-w-3xl">
              <Badge tone="brand" className="px-3 py-1 text-xs">
                Features
              </Badge>
              <h1 className="mt-6 text-4xl leading-[1.1] font-semibold tracking-tight text-ink-950 sm:text-5xl">
                Everything you need to collect client documents
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-ink-600">
                CloseRoom is a client document portal built around one job:
                getting the right files from your clients with as little
                chasing as possible — and showing you exactly what’s blocking
                close.
              </p>
              <p className="mt-4 text-base leading-relaxed text-ink-600">
                No AI features, no bank feeds, no bloated practice suite — just
                the workflow between “please send your statements” and
                “approved.”
              </p>
            </div>
          </div>
        </section>

        <FeatureDetails />
        <HowItWorks />
        <CtaBand />
      </main>
      <JsonLd data={breadcrumbSchema(breadcrumbs)} />
    </>
  );
}
