import type { ReactNode } from "react";
import Link from "next/link";
import { IconCheck, LogoMark } from "@/components/ui/icons";

const highlights = [
  "Send clients one secure magic link — no account or app needed.",
  "See every outstanding document and who is blocking each close.",
  "Review uploads, request changes, and keep a complete audit trail.",
];

export interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main id="main-content" className="flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-6 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-10 lg:px-8 lg:py-10">
        {/* Brand panel — desktop only */}
        <aside className="relative hidden overflow-hidden rounded-3xl bg-ink-950 p-10 text-white lg:flex lg:flex-col lg:justify-between lg:gap-12 xl:p-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full bg-brand-600/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-brand-500/15 blur-3xl"
          />

          <div className="relative">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-lg text-white"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white">
                <LogoMark className="h-5 w-5" />
              </span>
              <span className="text-base font-semibold tracking-tight">
                CloseRoom
              </span>
            </Link>

            <p className="mt-14 text-xs font-semibold tracking-[0.18em] text-brand-300 uppercase">
              Client document portal
            </p>
            <h2 className="mt-4 max-w-md font-display text-3xl leading-tight font-semibold text-white xl:text-4xl">
              Close the books without chasing email threads.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-200">
              The calm, secure place for small bookkeeping and tax firms to
              collect documents from clients.
            </p>

            <ul className="mt-10 space-y-4">
              {highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm leading-relaxed text-ink-100"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500/25 text-brand-300">
                    <IconCheck className="h-3 w-3" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="relative flex items-center gap-2 text-xs text-ink-400">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-brand-400"
            />
            Built for 1–5 person bookkeeping and tax firms.
          </p>
        </aside>

        {/* Form column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto mb-8 flex w-full max-w-md items-center lg:hidden">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-lg text-ink-950"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
                <LogoMark className="h-5 w-5" />
              </span>
              <span className="text-base font-semibold tracking-tight">
                CloseRoom
              </span>
            </Link>
          </div>

          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center lg:flex-none">
            {children}
          </div>

          <p className="mt-8 text-center text-xs text-ink-400 lg:mt-10">
            Secure client document portal for bookkeeping firms
          </p>
        </div>
      </div>
    </main>
  );
}
