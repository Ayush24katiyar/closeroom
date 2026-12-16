import Link from "next/link";
import { FooterPlate } from "@/components/marketing/footer-plate";
import { FooterStamp } from "@/components/marketing/footer-stamp";
import { LocalTime } from "@/components/marketing/local-time";
import { IconArrowRight, LogoMark } from "@/components/ui/icons";
import { getAllPosts } from "@/content/blog/posts";
import { formatDate } from "@/lib/utils";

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
  "font-mono text-[11px] tracking-[0.14em] text-accent-300 uppercase";
const navLinkStyles =
  "text-sm text-ink-200 transition-colors duration-150 hover:text-paper hover:underline hover:decoration-dotted hover:decoration-accent-300 hover:underline-offset-[5px]";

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
      <ul className="mt-4 space-y-2.5">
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
      {/* Ledger-ruling backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[600px] bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_31px,rgba(247,244,236,0.045)_31px,rgba(247,244,236,0.045)_32px)]"
      />

      <div className="relative mx-auto w-full max-w-6xl px-6 pt-14 pb-10 lg:pt-16">
        <div className="grid gap-x-10 gap-y-12 lg:grid-cols-12">
          {/* Brand block */}
          <div className="lg:col-span-5">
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

            <p className="mt-8 font-mono text-[11px] tracking-[0.16em] text-accent-300 uppercase">
              [ Closing time ]
            </p>
            <p className="mt-3 text-[2.5rem] leading-[1.02] font-semibold tracking-[-0.03em] text-paper sm:text-5xl">
              Here’s to a{" "}
              <span className="text-accent-300 whitespace-nowrap">
                quiet close.
              </span>
            </p>
            <p className="mt-4 max-w-md text-sm leading-6 text-ink-300">
              CloseRoom is the client document portal for 1–5 person bookkeeping
              firms. Send one magic link, collect what you need, and see what’s
              blocking close.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link
                href="/register"
                className="group inline-flex h-12 w-full max-w-[20rem] items-center justify-between gap-4 rounded-full border border-ink-600 bg-ink-900/60 pr-1.5 pl-5 text-sm font-medium text-paper transition-colors duration-150 hover:border-paper hover:bg-paper hover:text-ink-950"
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
            <p className="mt-4 font-mono text-[11px] leading-5 text-ink-400">
              Flat per-firm pricing from $29/mo · Unlimited clients and requests
            </p>
          </div>

          {/* Directory */}
          <div className="lg:col-span-7">
            <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:gap-x-10">
              <FooterColumn label="Product" links={productLinks} />
              <FooterColumn label="Explore" links={exploreLinks} />
              <FooterColumn label="Free tools" links={freeToolLinks} />

              <nav
                aria-label="From the notebook"
                className="col-span-2 sm:col-span-1"
              >
                <p className={labelStyles}>[ From the notebook ]</p>
                <ul className="mt-4 space-y-4">
                  {posts.map((post) => (
                    <li key={post.slug}>
                      <Link
                        href={`/blog/${post.slug}`}
                        className="group block"
                      >
                        <span className="line-clamp-2 text-[13px] leading-5 text-ink-200 transition-colors duration-150 group-hover:text-paper">
                          {post.title}
                        </span>
                        <span className="mt-1 block font-mono text-[11px] leading-4 text-ink-400">
                          {post.category} · {formatDate(post.publishedAt)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="mt-5">
                  <Link href="/blog" className={navLinkStyles}>
                    All articles{" "}
                    <span aria-hidden="true">→</span>
                  </Link>
                </p>
              </nav>
            </div>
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

      {/* Closing plate */}
      <div className="relative">
        <FooterPlate />
        <div className="absolute top-4 right-4 z-10 hidden origin-top-right scale-[0.72] md:block lg:top-8 lg:right-6 lg:scale-[0.88] xl:top-10 xl:right-16 xl:scale-100">
          <div className="pointer-events-none">
            <FooterStamp />
          </div>
        </div>
      </div>
    </footer>
  );
}
