import { CtaLink } from "@/components/marketing/cta-link";
import { IconArrowRight } from "@/components/ui/icons";

export function CtaBand() {
  return (
    <section
      aria-labelledby="cta-heading"
      className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-20"
    >
      <div className="relative overflow-hidden rounded-3xl bg-brand-800 px-6 py-14 text-center sm:px-12 sm:py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-brand-600/60 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-accent-500/20 blur-3xl"
        />

        <div className="relative mx-auto max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.18em] text-brand-200 uppercase">
            Ready when you are
          </p>
          <h2
            id="cta-heading"
            className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl"
          >
            Close the month without chasing clients.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-brand-100">
            Send your first magic link this week. Flat pricing from $29/mo with
            unlimited clients and unlimited requests.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <CtaLink href="/register" variant="secondary" size="lg">
              Start free
              <IconArrowRight className="h-4 w-4" />
            </CtaLink>
            <CtaLink href="/pricing" variant="outline" size="lg">
              See pricing
            </CtaLink>
          </div>
        </div>
      </div>
    </section>
  );
}
