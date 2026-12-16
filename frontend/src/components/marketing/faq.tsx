import { IconPlus } from "@/components/ui/icons";

export interface FaqItem {
  question: string;
  answer: string;
}

export interface FaqProps {
  items: FaqItem[];
  heading?: string;
  eyebrow?: string;
  intro?: string;
  id?: string;
}

/**
 * Native <details>/<summary> accordion — accessible and keyboard-friendly with
 * no client JavaScript.
 */
export function Faq({
  items,
  heading = "Frequently asked questions",
  eyebrow,
  intro,
  id = "faq",
}: FaqProps) {
  const headingId = `${id}-heading`;

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="mx-auto grid w-full max-w-6xl gap-8 px-6 py-16 sm:py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16"
    >
      <div>
        {eyebrow ? (
          <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h2
          id={headingId}
          className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink-950 sm:text-4xl"
        >
          {heading}
        </h2>
        {intro ? (
          <p className="mt-4 max-w-md text-base leading-relaxed text-ink-600">
            {intro}
          </p>
        ) : null}
      </div>

      <div className="divide-y divide-ink-200 border-y border-ink-200 bg-surface">
        {items.map((item) => (
          <details key={item.question} className="group px-1 sm:px-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left text-base font-medium text-ink-950 marker:hidden [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <IconPlus
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-ink-400 transition-colors duration-150 group-open:rotate-45 group-open:text-brand-700"
              />
            </summary>
            <p className="pb-5 text-sm leading-relaxed text-ink-600 sm:pr-10">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
