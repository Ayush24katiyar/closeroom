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
      className="mx-auto w-full max-w-3xl px-6 py-16 sm:py-20"
    >
      <div className="text-center">
        {eyebrow ? (
          <p className="text-xs font-semibold tracking-[0.18em] text-brand-700 uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h2
          id={headingId}
          className="mt-3 text-3xl font-semibold tracking-tight text-ink-950 sm:text-4xl"
        >
          {heading}
        </h2>
        {intro ? (
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-ink-600">
            {intro}
          </p>
        ) : null}
      </div>

      <div className="mt-10 divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-surface shadow-card">
        {items.map((item) => (
          <details key={item.question} className="group px-5 sm:px-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left text-base font-medium text-ink-950 marker:hidden [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-ink-200 text-ink-500 transition-transform duration-150 group-open:rotate-45 group-open:border-brand-200 group-open:bg-brand-50 group-open:text-brand-700"
              >
                <IconPlus className="h-3.5 w-3.5" />
              </span>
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
