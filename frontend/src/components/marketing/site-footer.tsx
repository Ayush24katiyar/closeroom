import { FooterPlate } from "@/components/marketing/footer-plate";
import { FooterStamp } from "@/components/marketing/footer-stamp";
import { LocalTime } from "@/components/marketing/local-time";

export function SiteFooter() {
  return (
    <footer className="on-dark relative overflow-hidden bg-ink-950 text-paper">
      {/* Closing plate */}
      <div className="relative">
        <FooterPlate />
        <div className="absolute top-4 right-4 z-10 hidden origin-top-right scale-[0.72] md:block lg:top-8 lg:right-6 lg:scale-[0.88] xl:top-10 xl:right-16 xl:scale-100">
          <div className="pointer-events-none">
            <FooterStamp />
          </div>
        </div>
      </div>

      {/* Colophon */}
      <div className="relative border-t border-ink-800">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-4 text-xs text-ink-400 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-6">
          <p>© 2026 CloseRoom · Built for 1–5 person bookkeeping firms.</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <p className="font-mono text-[11px] text-ink-300">
              Local time · <LocalTime />
            </p>
            <p className="text-ink-300">Have a lovely close.</p>
            <a
              href="#main-content"
              className="inline-flex items-center gap-1 text-ink-300 transition-colors duration-150 hover:text-paper hover:underline hover:decoration-dotted hover:decoration-accent-300 hover:underline-offset-[5px]"
            >
              <span aria-hidden="true">↑</span>
              Back to top
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
