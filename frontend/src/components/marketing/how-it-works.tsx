const steps = [
  {
    number: "01",
    title: "Build a checklist template",
    description:
      "Save the documents you ask for every month or year-end as a reusable template — bank statements, payroll reports, receipts, loan statements. Add it once, reuse it for every client.",
  },
  {
    number: "02",
    title: "Send a magic link",
    description:
      "Pick a client and a template, set a due date, and send one link. Clients upload from any device — no account, no password, no back-and-forth email.",
  },
  {
    number: "03",
    title: "Watch what’s blocking close",
    description:
      "The dashboard shows who still owes documents, what’s overdue and what’s waiting for your review. Reminders go out automatically; you approve uploads or request changes.",
  },
];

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
            From “I’ll send those over” to a closed month in three steps
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-600">
            No migration project and no new client logins. Set up a template,
            send a link, and let the dashboard tell you where to look next.
          </p>
        </div>

        <ol className="mt-12 grid border-t border-ink-200 md:grid-cols-3 md:divide-x md:divide-ink-200">
          {steps.map((step) => (
            <li
              key={step.number}
              className="border-b border-ink-200 py-6 md:border-b-0 md:px-6 md:first:pl-0 md:last:pr-0"
            >
              <span className="font-mono text-xs text-ink-500 tabular-nums">
                {step.number}
              </span>
              <h3 className="mt-3 text-lg font-semibold tracking-tight text-ink-950">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
