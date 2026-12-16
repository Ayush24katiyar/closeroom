import Link from "next/link";
import type { ReactNode } from "react";
import { buttonStyles } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/icons";

export interface UploadStatePanelProps {
  /** Decorative status glyph rendered small and muted above the heading. */
  icon: ReactNode;
  heading: string;
  message: ReactNode;
  /** Optional primary action (e.g. a Retry button). */
  action?: ReactNode;
  /** Show a quiet link back to the CloseRoom home page. */
  homeLink?: boolean;
}

/** Centered flat panel for invalid-link, expired-link and error states. */
export function UploadStatePanel({
  icon,
  heading,
  message,
  action,
  homeLink = false,
}: UploadStatePanelProps) {
  return (
    <main
      id="main-content"
      className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 sm:py-16"
    >
      <div className="w-full max-w-md rounded-lg border border-ink-200 bg-surface p-6 text-center sm:p-8">
        <div className="flex flex-col items-center gap-4">
          <span className="inline-flex items-center gap-2 text-ink-950">
            <LogoMark className="h-4 w-4" />
            <span className="text-sm font-semibold tracking-tight">
              CloseRoom
            </span>
          </span>
          <span
            className="text-ink-400 [&>svg]:h-5 [&>svg]:w-5"
            aria-hidden="true"
          >
            {icon}
          </span>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold tracking-tight text-ink-950 sm:text-2xl">
              {heading}
            </h1>
            <p className="text-sm leading-relaxed text-ink-600">{message}</p>
          </div>
          {action || homeLink ? (
            <div className="mt-1 flex flex-col items-center gap-2">
              {action}
              {homeLink ? (
                <Link
                  href="/"
                  className={buttonStyles({ variant: "outline", size: "md" })}
                >
                  Go to CloseRoom
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
