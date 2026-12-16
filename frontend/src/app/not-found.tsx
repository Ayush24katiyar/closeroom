import Link from "next/link";
import { CtaLink } from "@/components/marketing/cta-link";
import { LogoMark } from "@/components/ui/icons";

const footerLinkStyles =
  "rounded-sm font-medium text-brand-700 underline decoration-brand-300 underline-offset-4 transition-colors hover:text-brand-800 hover:decoration-brand-600";

/**
 * Root 404. It renders at the root layout level (outside the marketing route
 * group), so it carries its own compact header and footer and cannot rely on
 * the marketing layout.
 */
export default function NotFound() {
  return (
    <>
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-6">
        <Link
          href="/"
          aria-label="CloseRoom home"
          className="flex items-center gap-2.5 rounded-lg"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <LogoMark className="h-5 w-5" />
          </span>
          <span className="text-[1.05rem] font-semibold tracking-tight text-ink-950">
            CloseRoom
          </span>
        </Link>
      </header>

      <main
        id="main-content"
        className="flex flex-1 items-center justify-center px-6 py-16 sm:py-24"
      >
        <div className="w-full max-w-xl text-center">
          <p className="text-xs font-semibold tracking-[0.18em] text-brand-700 uppercase">
            404
          </p>
          <h1 className="mt-4 font-display text-4xl leading-[1.1] font-semibold tracking-tight text-ink-950 sm:text-5xl">
            Page not found
          </h1>
          <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-ink-600">
            The link may be out of date, or the page may have moved. Let’s get
            you back to something useful.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <CtaLink href="/" size="lg">
              Back to home
            </CtaLink>
            <CtaLink href="/features" variant="outline" size="lg">
              Explore features
            </CtaLink>
          </div>

          <nav aria-label="Helpful links" className="mt-8 text-sm text-ink-500">
            <span>Or visit </span>
            <Link href="/pricing" className={footerLinkStyles}>
              pricing
            </Link>
            <span>, </span>
            <Link href="/alternatives" className={footerLinkStyles}>
              alternatives
            </Link>
            <span> or the </span>
            <Link href="/blog" className={footerLinkStyles}>
              blog
            </Link>
            <span>.</span>
          </nav>
        </div>
      </main>

      <footer className="border-t border-ink-100">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-6 py-6 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 CloseRoom. All rights reserved.</p>
          <p>Built for 1–5 person bookkeeping firms.</p>
        </div>
      </footer>
    </>
  );
}
