import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Upload documents",
  description: "Securely upload the documents your bookkeeper requested.",
  robots: { index: false, follow: false },
};

export default function UploadLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <header className="border-b border-ink-100 bg-paper">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <LogoMark className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-ink-950">
              CloseRoom
            </span>
          </Link>
        </div>
      </header>

      {children}

      <footer className="border-t border-ink-100 bg-paper">
        <p className="mx-auto w-full max-w-3xl px-4 py-6 text-center text-xs text-ink-500 sm:px-6">
          Secure document upload · Powered by CloseRoom
        </p>
      </footer>
    </div>
  );
}
