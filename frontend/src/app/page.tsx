import { LogoMark } from "@/components/ui/icons";

/**
 * Placeholder home page — owned by the foundation only until the marketing
 * builder replaces it with the real landing page (see DESIGN_SYSTEM.md).
 */
export default function HomePage() {
  return (
    <main
      id="main-content"
      className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white">
        <LogoMark className="h-7 w-7" />
      </span>
      <p className="text-xs font-semibold tracking-[0.2em] text-brand-700 uppercase">
        CloseRoom
      </p>
      <h1 className="font-display text-4xl font-semibold tracking-tight text-ink-950">
        CloseRoom is getting ready
      </h1>
      <p className="max-w-md text-sm leading-relaxed text-ink-500">
        The client document portal for bookkeepers and tax firms. The marketing
        site will replace this placeholder.
      </p>
    </main>
  );
}
