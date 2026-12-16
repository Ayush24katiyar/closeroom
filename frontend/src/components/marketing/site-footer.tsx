import Link from "next/link";
import { CtaLink } from "@/components/marketing/cta-link";
import { FooterStamp } from "@/components/marketing/footer-stamp";
import { LocalTime } from "@/components/marketing/local-time";
import { LogoMark } from "@/components/ui/icons";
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
  "font-mono text-[11px] tracking-wide text-ink-500 uppercase";
const navLinkStyles =
  "text-sm text-ink-600 transition-colors duration-150 hover:text-ink-950 hover:underline hover:decoration-dotted hover:decoration-ink-400 hover:underline-offset-[5px]";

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
    <footer className="overflow-hidden border-t border-ink-200 bg-ink-50">
      {/* Sign-off band */}
      <div className="mx-auto w-full max-w-6xl px-6 py-12 lg:py-14">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-14">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <Link
                href="/"
                aria-label="CloseRoom home"
                className="inline-flex items-center gap-2.5"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 text-paper">
                  <LogoMark className="h-4 w-4" />
                </span>
                <span className="text-base font-semibold tracking-tight text-ink-950">
                  CloseRoom
                </span>
              </Link>
              <span
                aria-hidden="true"
                className="hidden h-5 w-px bg-ink-300 sm:block"
              />
              <p className={labelStyles}>[ Closing Time ]</p>
            </div>

            <p className="mt-4 text-3xl leading-[1.06] font-semibold tracking-[-0.025em] text-ink-950 sm:text-4xl lg:text-[2.75rem]">
              Here’s to a quiet close.
            </p>
            <p className="mt-4 max-w-xl text-[15px] leading-6 text-ink-600">
              CloseRoom is the client document portal for 1–5 person bookkeeping
              firms. Send one magic link, collect what you need, and see what’s
              blocking close.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <CtaLink href="/register" variant="primary" size="md">
                Get started
              </CtaLink>
              <Link
                href="/login"
                className="text-sm font-medium text-ink-600 transition-colors duration-150 hover:text-ink-950"
              >
                Log in
              </Link>
            </div>
            <p className="mt-4 font-mono text-[11px] leading-5 whitespace-nowrap text-ink-500">
              Flat per-firm pricing from $29/mo.
            </p>
          </div>

          <div className="flex justify-center lg:justify-end lg:pr-2">
            <FooterStamp />
          </div>
        </div>
      </div>

      {/* Directory */}
      <div className="border-t border-ink-200">
        <div className="mx-auto grid w-full max-w-6xl gap-x-10 gap-y-10 px-6 py-9 sm:grid-cols-2 lg:grid-cols-[0.8fr_0.8fr_0.9fr_1.5fr] lg:py-10">
          <FooterColumn label="Product" links={productLinks} />
          <FooterColumn label="Explore" links={exploreLinks} />
          <FooterColumn label="Free tools" links={freeToolLinks} />

          <nav aria-label="From the notebook">
            <p className={labelStyles}>[ From the notebook ]</p>
            <ul className="mt-4 space-y-4">
              {posts.map((post) => (
                <li key={post.slug}>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="group block"
                  >
                    <span className="line-clamp-2 text-[13px] leading-5 text-ink-600 transition-colors duration-150 group-hover:text-ink-950">
                      {post.title}
                    </span>
                    <span className="mt-1 block font-mono text-[11px] leading-4 text-ink-500">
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

      {/* Colophon */}
      <div className="border-t border-ink-200">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-4 text-xs text-ink-500 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p>© 2026 CloseRoom</p>
            <span aria-hidden="true" className="text-ink-300">
              ·
            </span>
            <p>Built for 1–5 person bookkeeping firms.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <p className="font-mono text-[11px] text-ink-500">
              Local time · <LocalTime />
            </p>
            <p className="text-ink-600">Have a lovely close.</p>
            <a
              href="#main-content"
              className="inline-flex items-center gap-1 text-ink-600 transition-colors duration-150 hover:text-ink-950 hover:underline hover:decoration-dotted hover:decoration-ink-400 hover:underline-offset-[5px]"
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
