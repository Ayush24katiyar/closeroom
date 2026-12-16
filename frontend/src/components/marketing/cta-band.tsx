import { CtaLink } from "@/components/marketing/cta-link";
import { IconArrowRight } from "@/components/ui/icons";

export function CtaBand() {
  return (
    <section
      aria-labelledby="cta-heading"
      className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-20"
    >
      <div className="rounded-lg bg-ink-950 px-6 py-14 text-center text-paper sm:px-12 sm:py-16">
        <div className="mx-auto max-w-2xl">
          <p className="font-mono text-[11px] tracking-wide text-ink-400 uppercase">
            Ready when you are
          </p>
          <h2
            id="cta-heading"
            className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-paper sm:text-4xl"
          >
            Close the month without chasing clients.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-300">
            Send your first magic link this week. Flat pricing from $29/mo with
            unlimited clients and unlimited requests.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <CtaLink href="/register" variant="inverse" size="lg">
              Get started
              <IconArrowRight className="h-4 w-4" />
            </CtaLink>
            <CtaLink href="/pricing" variant="inverseOutline" size="lg">
              See pricing
            </CtaLink>
          </div>
        </div>
      </div>
    </section>
  );
}
