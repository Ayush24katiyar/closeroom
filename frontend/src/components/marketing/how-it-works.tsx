import { LifecycleWalkthrough } from "@/components/marketing/how-it-works-walkthrough";

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="border-y border-ink-200 bg-surface"
    >
      <div className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-20">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
            How it works
          </p>
          <h2
            id="how-it-works-heading"
            className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink-950 sm:text-4xl"
          >
            From “I’ll send those over” to a closed month in four steps
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-600">
            No migration project and no new client logins. Build the checklist,
            send one link, review uploads and see what’s left before close.
          </p>
        </div>

        <LifecycleWalkthrough />
      </div>
    </section>
  );
}
