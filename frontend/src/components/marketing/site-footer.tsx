import Link from "next/link";
import { LogoMark } from "@/components/ui/icons";

const productLinks = [
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/alternatives", label: "Alternatives" },
  { href: "/blog", label: "Blog" },
];

const startLinks = [
  { href: "/register", label: "Create account" },
  { href: "/login", label: "Log in" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-ink-200 bg-paper">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-[1.7fr_1fr_1fr] lg:gap-16 lg:py-14">
        <div className="max-w-sm">
          <Link
            href="/"
            aria-label="CloseRoom home"
            className="inline-flex items-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-600 text-paper">
              <LogoMark className="h-[18px] w-[18px]" />
            </span>
            <span className="text-base font-semibold tracking-tight text-ink-950">
              CloseRoom
            </span>
          </Link>
          <p className="mt-4 text-sm leading-6 text-ink-600">
            The client document portal for small bookkeeping firms. Send one
            magic link, collect what you need, and see what’s blocking close.
          </p>
        </div>

        <nav aria-label="Product">
          <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
            Product
          </p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {productLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-ink-600 transition-colors duration-150 hover:text-ink-950"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Get started">
          <p className="font-mono text-[11px] tracking-wide text-ink-500 uppercase">
            Get started
          </p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {startLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-ink-600 transition-colors duration-150 hover:text-ink-950"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-ink-100">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-6 py-5 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 CloseRoom. All rights reserved.</p>
          <p>Built for 1–5 person bookkeeping firms.</p>
        </div>
      </div>
    </footer>
  );
}
