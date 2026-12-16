import type { ReactNode } from "react";

export interface MarketingPageHeaderProps {
  kicker: string;
  title: string;
  children?: ReactNode;
}

/** Flat editorial masthead shared by the marketing sub-pages. */
export function MarketingPageHeader({
  kicker,
  title,
  children,
}: MarketingPageHeaderProps) {
  return (
    <section className="border-b border-ink-200">
      <div className="mx-auto w-full max-w-6xl px-6 pt-12 pb-10 sm:pt-16 sm:pb-12">
        <div className="max-w-3xl">
          <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
            {kicker}
          </p>
          <h1 className="mt-4 text-4xl leading-[1.08] font-semibold tracking-[-0.02em] text-ink-950 sm:text-5xl">
            {title}
          </h1>
          {children ? (
            <div className="mt-5 space-y-3 text-base leading-relaxed text-ink-600 sm:text-lg">
              {children}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
