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
      {/* Night ledger — desktop only */}
      <aside className="on-dark relative hidden min-h-dvh flex-col overflow-hidden border-r border-ink-900 bg-ink-950 text-paper lg:flex">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_31px,rgba(247,244,236,0.045)_31px,rgba(247,244,236,0.045)_32px)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-24 h-[420px] w-[420px] rounded-full bg-accent-500/10 blur-3xl" />
        <div className="relative z-10 flex flex-1 flex-col p-10 xl:p-14">
          <Link
            href="/"
            className="inline-flex w-fit items-center gap-2 rounded-full text-paper"
          >
            <LogoMark className="h-[22px] w-[22px] text-paper" />
            <span className="text-[1.0625rem] font-semibold tracking-[-0.02em]">
              CloseRoom
            </span>
          </Link>

          <div className="my-auto max-w-md py-10">
            <p className="font-mono text-[11px] tracking-[0.16em] text-accent-300 uppercase">
              [ Client document portal ]
            </p>
            <h2 className="mt-3 text-3xl leading-tight font-semibold tracking-[-0.02em] text-paper xl:text-4xl">
              Close the books without chasing email threads.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-200">
              The calm, secure place for small bookkeeping and tax firms to
              collect documents from clients.
            </p>

            <ul className="mt-9 max-w-md divide-y divide-ink-800 border-y border-ink-800">
              {highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 py-3.5 text-sm leading-relaxed text-ink-200"
                >
                  <IconCheck className="mt-1 h-3.5 w-3.5 shrink-0 text-accent-300" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="font-mono text-[11px] text-ink-400">
            Built for 1–5 person bookkeeping and tax firms
          </p>
        </div>
      </aside>

      {/* Form column */}
      <div className="relative flex min-w-0 flex-col bg-paper px-4 py-6 sm:px-6 lg:px-12 lg:py-10 xl:px-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_39px,rgba(28,26,22,0.035)_39px,rgba(28,26,22,0.035)_40px)]"
        />

        <div className="relative mb-8 flex lg:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full py-1 pr-2 text-ink-950"
          >
            <LogoMark className="h-[22px] w-[22px]" />
            <span className="text-[1.0625rem] font-semibold tracking-[-0.02em]">
              CloseRoom
            </span>
          </Link>
        </div>

        <div className="relative flex flex-1 flex-col justify-center">
          <div className="mx-auto w-full max-w-[26rem]">{children}</div>
        </div>

        <p className="relative mx-auto mt-8 w-full max-w-[26rem] border-t border-ink-200 pt-4 font-mono text-[11px] text-ink-500 lg:mt-10">
          Secure client document portal for bookkeeping firms
        </p>
      </div>
    </main>
  );
}
