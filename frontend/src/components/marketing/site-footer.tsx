import Link from "next/link";
import { FooterPlate } from "@/components/marketing/footer-plate";
import { LocalTime } from "@/components/marketing/local-time";

const productLinks = [
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/alternatives", label: "Alternatives" },
  { href: "/blog", label: "Blog" },
];

const exploreLinks = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#features-heading", label: "What’s included" },
  { href: "/pricing#pricing-faq", label: "Pricing FAQ" },
  { href: "/alternatives#alternatives-faq", label: "Alternatives FAQ" },
];

const labelStyles =
  "text-balance font-mono text-[11px] tracking-[0.14em] text-accent-300 uppercase";
const navLinkStyles =
  "text-sm leading-5 text-ink-200 transition-colors duration-150 hover:text-paper hover:underline hover:decoration-dotted hover:decoration-accent-300 hover:underline-offset-[5px]";

function FooterColumn({
  label,
  links,
}: {
  label: string;
  links: { href: string; label: string }[];
}) {
  return (
    <nav aria-label={label}>
      <p className={labelStyles}>[ {label} ]</p>
      <ul className="mt-3 space-y-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className={navLinkStyles}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="on-dark relative overflow-hidden bg-ink-950 text-paper">
      {/* Content — Product and Explore links printed over the sky on lg+ */}
      <div className="relative z-10 mx-auto w-full max-w-6xl px-6 pt-12 pb-10 lg:min-h-[28rem] lg:pt-16 lg:pb-14">
        <div className="grid max-w-md grid-cols-2 gap-x-10 sm:gap-x-14 lg:max-w-[30rem]">
          <FooterColumn label="Product" links={productLinks} />
          <FooterColumn label="Explore" links={exploreLinks} />
        </div>
      </div>

      {/* Art */}
      <div className="relative lg:absolute lg:inset-0 lg:z-0">
        <FooterPlate />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden lg:block lg:bg-[linear-gradient(to_right,rgba(11,10,8,0.84)_0%,rgba(11,10,8,0.8)_34%,rgba(11,10,8,0.6)_47%,rgba(11,10,8,0.26)_58%,rgba(11,10,8,0.05)_66%,rgba(11,10,8,0)_72%)]"
        />
      </div>

      {/* Colophon */}
      <div className="relative z-10 border-t border-ink-800 bg-ink-950">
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
