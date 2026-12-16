import { CtaLink } from "@/components/marketing/cta-link";
import { Badge } from "@/components/ui/badge";
import { IconCheck } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

interface Plan {
  name: string;
  price: string;
  tagline: string;
  badge?: string;
  highlighted?: boolean;
  features: string[];
}

const plans: Plan[] = [
  {
    name: "Starter",
    price: "$29",
    tagline:
      "Everything a small firm needs to collect client documents and close on time.",
    features: [
      "Unlimited clients",
      "Unlimited document requests",
      "Magic-link uploads",
      "Automated reminders",
      "Close-blocking dashboard",
      "Review & request changes",
      "Audit log",
    ],
  },
  {
    name: "Studio",
    price: "$49",
    tagline:
      "For growing firms that want hands-on setup and priority support.",
    badge: "For growing firms",
    highlighted: true,
    features: [
      "Everything in Starter",
      "Priority email support",
      "Guided onboarding & template setup",
    ],
  },
];

export function PricingCards() {
  return (
    <div>
      <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
        {plans.map((plan) => {
          const headingId = `plan-${plan.name.toLowerCase()}`;
          return (
            <article
              key={plan.name}
              aria-labelledby={headingId}
              className={cn(
                "flex h-full flex-col rounded-lg border bg-surface p-6 sm:p-8",
                plan.highlighted
                  ? "border-ink-900 border-t-2 border-t-brand-600"
                  : "border-ink-200",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3
                  id={headingId}
                  className="text-lg font-semibold tracking-tight text-ink-950"
                >
                  {plan.name}
                </h3>
                {plan.badge ? <Badge tone="brand">{plan.badge}</Badge> : null}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                {plan.tagline}
              </p>

              <p className="mt-6 flex items-baseline gap-1">
                <span className="text-5xl font-semibold tracking-tight text-ink-950 tabular-nums">
                  {plan.price}
                </span>
                <span className="text-sm font-medium text-ink-500">/mo</span>
              </p>
              <p className="mt-1.5 text-xs text-ink-500">
                Flat monthly price per firm.
              </p>

              <ul className="mt-6 flex-1 divide-y divide-ink-100 border-t border-ink-200 text-sm">
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2.5 py-2.5 text-ink-700"
                  >
                    <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <CtaLink
                href="/register"
                variant={plan.highlighted ? "primary" : "outline"}
                size="lg"
                fullWidth
                className="mt-8"
                aria-label={`Get started with the ${plan.name} plan`}
              >
                Get started
              </CtaLink>
            </article>
          );
        })}
      </div>

      <p className="mx-auto mt-6 max-w-2xl text-center text-sm leading-relaxed text-ink-500">
        Prices in USD, per firm, per month. Flat rate — unlimited clients and
        document requests on every plan.
      </p>
    </div>
  );
}
