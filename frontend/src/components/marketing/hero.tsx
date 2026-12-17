import { CtaLink } from "@/components/marketing/cta-link";
import { HeroSwitcher } from "@/components/marketing/hero-switcher";
import { IconArrowRight, IconCheck } from "@/components/ui/icons";

/** Hero with an interactive sample CloseRoom preview — no images, no fake customers. */
export function Hero() {
  return (
    <section>
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 py-14 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
        <div>
          <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
            Client document portal for bookkeeping firms
          </p>
          <h1 className="mt-5 text-4xl leading-[1.08] font-semibold tracking-[-0.02em] text-ink-950 sm:text-5xl lg:text-[3.3rem]">
            Stop chasing clients for{" "}
            <span className="text-brand-700">documents.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-600">
            CloseRoom gives bookkeeping firms one magic link to send, automated
            reminders, and a dashboard that shows exactly which client is
            holding up close — so you can finish the work instead of following
            up.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <CtaLink href="/register" size="lg">
              Get started
              <IconArrowRight className="h-4 w-4" />
            </CtaLink>
            <CtaLink href="#how-it-works" variant="outline" size="lg">
              See how it works
            </CtaLink>
          </div>

          <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-600">
            <li className="flex items-center gap-2">
              <IconCheck className="h-3.5 w-3.5 shrink-0 text-brand-600" />
              Flat pricing from $29/mo
            </li>
            <li className="flex items-center gap-2">
              <IconCheck className="h-3.5 w-3.5 shrink-0 text-brand-600" />
              Unlimited clients and requests
            </li>
          </ul>
        </div>

        <div>
          <HeroSwitcher />
        </div>
      </div>
    </section>
  );
}
