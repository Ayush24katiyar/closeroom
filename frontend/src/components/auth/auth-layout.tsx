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
    <main
      id="main-content"
      className="flex min-h-dvh flex-1 flex-col lg:grid lg:grid-cols-[1.05fr_0.95fr]"
    >
      {/* Ledger cover — desktop only */}
      <aside className="hidden flex-col justify-between border-r border-ink-800 bg-ink-950 p-10 text-paper lg:flex xl:p-14">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-sm text-paper"
          >
            <span className="flex h-7 w-7 items-center justify-center bg-brand-600 text-paper">
              <LogoMark className="h-4 w-4" />
            </span>
            <span className="text-base font-semibold tracking-tight">
              CloseRoom
            </span>
          </Link>

          <p className="mt-14 font-mono text-xs text-ink-400">
            Client document portal
          </p>
          <h2 className="mt-3 max-w-md text-3xl leading-tight font-semibold tracking-tight text-paper xl:text-4xl">
            Close the books without chasing email threads.
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-200">
            The calm, secure place for small bookkeeping and tax firms to
            collect documents from clients.
          </p>

          <ul className="mt-10 max-w-md border-t border-ink-800">
            {highlights.map((item) => (
              <li
                key={item}
                className="flex items-start gap-3 border-b border-ink-800 py-3.5 text-sm leading-relaxed text-ink-200"
              >
                <IconCheck className="mt-1 h-3.5 w-3.5 shrink-0 text-brand-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="border-t border-ink-800 pt-4 text-xs text-ink-400">
          Built for 1–5 person bookkeeping and tax firms.
        </p>
      </aside>

      {/* Form column */}
      <div className="flex min-w-0 flex-col bg-paper px-4 py-6 sm:px-6 lg:px-12 lg:py-10 xl:px-16">
        <div className="mb-8 flex lg:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-sm text-ink-950"
          >
            <span className="flex h-7 w-7 items-center justify-center bg-brand-600 text-paper">
              <LogoMark className="h-4 w-4" />
            </span>
            <span className="text-base font-semibold tracking-tight">
              CloseRoom
            </span>
          </Link>
        </div>

        <div className="flex flex-1 flex-col justify-center">
          <div className="mx-auto w-full max-w-md">{children}</div>
        </div>

        <p className="mx-auto mt-8 w-full max-w-md border-t border-ink-200 pt-4 text-xs text-ink-500 lg:mt-10">
          Secure client document portal for bookkeeping firms
        </p>
      </div>
    </main>
  );
}
