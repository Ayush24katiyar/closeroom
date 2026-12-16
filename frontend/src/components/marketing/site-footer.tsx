import Link from "next/link";
import { CtaLink } from "@/components/marketing/cta-link";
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

const labelStyles =
  "font-mono text-[11px] tracking-wide text-ink-500 uppercase";
const navLinkStyles =
  "text-sm text-ink-600 transition-colors duration-150 hover:text-ink-950";

export function SiteFooter() {
  const posts = getAllPosts().slice(0, 3);

  return (
    <footer className="overflow-hidden border-t border-ink-200 bg-paper">
      <div className="mx-auto grid w-full max-w-6xl gap-x-10 gap-y-10 px-6 pt-14 pb-12 sm:grid-cols-2 lg:grid-cols-[1.45fr_0.75fr_0.85fr_1.35fr] lg:pt-16">
        <div>
          <Link
            href="/"
            aria-label="CloseRoom home"
            className="inline-flex items-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-600 text-paper">
              <LogoMark className="h-[18px] w-[18px]" />
            </span>
            <span className="text-[1.05rem] font-semibold tracking-tight text-ink-950">
              CloseRoom
            </span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-6 text-ink-600">
            The client document portal for small bookkeeping firms. Send one
            magic link, collect what you need, and see what’s blocking close.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <CtaLink href="/register" variant="primary" size="sm">
              Get started
            </CtaLink>
            <Link href="/login" className={navLinkStyles}>
              Log in
            </Link>
          </div>
          <p className="mt-4 font-mono text-[11px] leading-5 text-ink-500">
            Flat per-firm pricing from $29/mo.
          </p>
        </div>

        <nav aria-label="Product">
          <p className={labelStyles}>Product</p>
          <ul className="mt-4 space-y-2.5">
            {productLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={navLinkStyles}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Explore">
          <p className={labelStyles}>Explore</p>
          <ul className="mt-4 space-y-2.5">
            {exploreLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={navLinkStyles}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Latest from the blog">
          <p className={labelStyles}>Latest from the blog</p>
          <ul className="mt-4 space-y-4">
            {posts.map((post) => (
              <li key={post.slug}>
                <Link
                  href={`/blog/${post.slug}`}
                  className="group block transition-colors duration-150"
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
              All articles
            </Link>
          </p>
        </nav>
      </div>

      <div className="border-t border-ink-100">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-6 py-5 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 CloseRoom. All rights reserved.</p>
          <p>Built for 1–5 person bookkeeping firms.</p>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none overflow-hidden select-none"
      >
        <div className="mx-auto w-full max-w-6xl px-6">
          <p className="-mb-[0.1em] text-[clamp(3rem,16vw,12.75rem)] leading-[0.78] font-semibold tracking-[-0.05em] whitespace-nowrap text-ink-950">
            CloseRoom<span className="text-brand-600">.</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
