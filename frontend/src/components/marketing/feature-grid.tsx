import type { ComponentType } from "react";
import Link from "next/link";
import {
  IconArrowRight,
  IconAudit,
  IconCheck,
  IconClock,
  IconDashboard,
  IconTemplates,
  IconUpload,
} from "@/components/ui/icons";
import type { IconProps } from "@/components/ui/icons";

interface Feature {
  title: string;
  description: string;
  icon: ComponentType<IconProps>;
}

const features: Feature[] = [
  {
    title: "Checklist templates",
    description:
      "Save the documents you request every month or year-end as reusable templates, then apply them to any client.",
    icon: IconTemplates,
  },
  {
    title: "Magic-link uploads",
    description:
      "Clients open one secure link and upload from phone or desktop. No account, no password, no app to install.",
    icon: IconUpload,
  },
  {
    title: "Automated reminders",
    description:
      "Reminders go out before the due date and again when items are overdue — plus manual nudges when you need one.",
    icon: IconClock,
  },
  {
    title: "Close-blocking dashboard",
    description:
      "See every client who is holding up close, what they still owe and how overdue it is, on one screen.",
    icon: IconDashboard,
  },
  {
    title: "Review & request changes",
    description:
      "Approve each upload or ask for a better copy with a note. Clients see exactly what to fix and re-upload.",
    icon: IconCheck,
  },
  {
    title: "Audit trail",
    description:
      "Every send, upload, reminder, approval and change request is recorded with who did it and when.",
    icon: IconAudit,
  },
];

export function FeatureGrid() {
  return (
    <section aria-labelledby="features-heading">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-20">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
            What’s included
          </p>
          <h2
            id="features-heading"
            className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink-950 sm:text-4xl"
          >
            Everything you need to close the month.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-600">
            Six focused tools — included on every plan, with unlimited clients
            and requests.
          </p>
        </div>

        <div className="mt-10 grid border-t border-ink-200 sm:grid-cols-2 sm:gap-x-12">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="flex items-start gap-4 border-b border-ink-200 py-5"
              >
                <Icon className="mt-1 h-4 w-4 shrink-0 text-ink-400" />
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-ink-950">
                    {feature.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-600">
                    {feature.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>

        <p className="mt-8">
          <Link
            href="/features"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 transition-colors duration-150 hover:text-brand-800"
          >
            See how every feature works
            <IconArrowRight className="h-4 w-4" />
          </Link>
        </p>
      </div>
    </section>
  );
}
