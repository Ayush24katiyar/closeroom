import Link from "next/link";
import type { ReactNode } from "react";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LogoMark } from "@/components/ui/icons";

export interface UploadStatePanelProps {
  /** Decorative status icon rendered in a soft brand circle. */
  icon: ReactNode;
  heading: string;
  message: ReactNode;
  /** Optional primary action (e.g. a Retry button). */
  action?: ReactNode;
  /** Show a quiet link back to the CloseRoom home page. */
  homeLink?: boolean;
}

/** Centered card for loading-error, invalid-link and expired-link states. */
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
      <Card className="w-full max-w-md p-6 text-center sm:p-8">
        <div className="flex flex-col items-center gap-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white">
            <LogoMark className="h-6 w-6" />
          </span>
          <span
            className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600 [&>svg]:h-6 [&>svg]:w-6"
            aria-hidden="true"
          >
            {icon}
          </span>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-ink-950">
              {heading}
            </h1>
            <p className="text-sm leading-relaxed text-ink-500">{message}</p>
          </div>
          {action ? <div className="mt-1">{action}</div> : null}
          {homeLink ? (
            <Link
              href="/"
              className={buttonStyles({ variant: "outline", size: "md" })}
            >
              Go to CloseRoom
            </Link>
          ) : null}
        </div>
      </Card>
    </main>
  );
}
