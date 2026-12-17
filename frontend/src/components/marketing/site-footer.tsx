import Link from "next/link";
import { FooterPlate } from "@/components/marketing/footer-plate";
import { FooterStamp } from "@/components/marketing/footer-stamp";
import { LocalTime } from "@/components/marketing/local-time";
import { IconArrowRight, LogoMark } from "@/components/ui/icons";
import { getAllPosts } from "@/content/blog/posts";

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

const freeToolLinks = [
  {
    href: "/blog/bookkeeping-client-document-checklist",
    label: "Client document checklist",
  },
  {
    href: "/blog/stop-chasing-clients-for-documents",
    label: "Stop chasing clients guide",
  },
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
  const posts = getAllPosts().slice(0, 3);

  return (
    <footer className="on-dark relative overflow-hidden bg-ink-950 text-paper">
      {/* Content */}
      <div className="relative z-10 mx-auto w-full max-w-6xl px-6 pt-14 pb-10 lg:pt-16 lg:pb-14">
        <div className="lg:max-w-[36rem]">
          <Link
            href="/"
            aria-label="CloseRoom home"
            className="inline-flex items-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-paper text-ink-950">
              <LogoMark className="h-[18px] w-[18px]" />
            </span>
            <span className="text-[1.05rem] font-semibold tracking-tight text-paper">
              CloseRoom
            </span>
          </Link>

          <p className="mt-7 font-mono text-[11px] tracking-[0.16em] text-accent-300 uppercase">
            [ Closing time ]
          </p>
          <p className="mt-2.5 text-[2.25rem] leading-[1.04] font-semibold tracking-[-0.03em] text-paper sm:text-[2.75rem]">
            Here’s to a{" "}
            <span className="whitespace-nowrap text-accent-300">
              quiet close.
            </span>
          </p>
          <p className="mt-4 max-w-md text-sm leading-6 text-ink-300">
            The client document portal for 1–5 person bookkeeping firms. Send one
            magic link, collect what you need, and see what’s blocking close.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              href="/register"
              className="group inline-flex h-12 w-full max-w-[19rem] items-center justify-between gap-4 rounded-full border border-ink-600 bg-ink-900/70 pr-1.5 pl-5 text-sm font-medium text-paper transition-colors duration-150 hover:border-paper hover:bg-paper hover:text-ink-950"
            >
              <span>Start your first close</span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper text-ink-950 transition-colors duration-150 group-hover:bg-ink-950 group-hover:text-paper">
                <IconArrowRight className="h-4 w-4" />
              </span>
            </Link>
            <Link
              href="/login"
              className="text-sm font-medium text-ink-200 underline decoration-dotted underline-offset-4 transition-colors hover:text-paper"
            >
              Log in
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-x-8 gap-y-8 sm:gap-x-12">
            <FooterColumn label="Product" links={productLinks} />
            <FooterColumn label="Explore" links={exploreLinks} />
            <FooterColumn label="Free tools" links={freeToolLinks} />

            <nav aria-label="From the notebook">
              <p className={labelStyles}>[ From the notebook ]</p>
              <ul className="mt-3 space-y-2">
                {posts.map((post) => (
                  <li key={post.slug}>
                    <Link
                      href={`/blog/${post.slug}`}
                      className={navLinkStyles}
                    >
                      {post.title}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/blog" className={navLinkStyles}>
                    All articles <span aria-hidden="true">→</span>
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      </div>

      {/* Art */}
      <div className="relative lg:absolute lg:inset-0 lg:z-0">
        <FooterPlate />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden lg:block lg:bg-[linear-gradient(to_right,rgba(11,10,8,0.84)_0%,rgba(11,10,8,0.8)_34%,rgba(11,10,8,0.6)_47%,rgba(11,10,8,0.26)_58%,rgba(11,10,8,0.05)_66%,rgba(11,10,8,0)_72%)]"
        />
        <div className="absolute top-4 right-4 z-10 hidden origin-top-right scale-[0.72] md:block lg:top-8 lg:right-6 lg:scale-[0.88] xl:top-10 xl:right-16 xl:scale-100">
          <div className="pointer-events-none">
            <FooterStamp />
          </div>
        </div>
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
