import type { ReactNode } from "react";
import Link from "next/link";
import { BlogCard } from "@/components/marketing/blog-card";
import { BackLink } from "@/components/ui/back-link";
import { IconPlus } from "@/components/ui/icons";
import type { BlogPost } from "@/content/blog/posts";
import { formatDate } from "@/lib/utils";

const INLINE_LINK =
  /\[([^\]]+)\]\((\/[^)\s]*|https?:\/\/[^)\s]+)\)/g;

const inlineLinkStyles =
  "font-medium text-brand-700 underline decoration-brand-300 underline-offset-2 transition-colors hover:text-brand-800 hover:decoration-brand-600";

/** Turns `[label](/path)` and `[label](https://…)` into real anchors. */
function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(INLINE_LINK)) {
    const index = match.index ?? 0;
    if (index > lastIndex) nodes.push(text.slice(lastIndex, index));

    const [full, label, href] = match;
    if (href.startsWith("/")) {
      nodes.push(
        <Link key={`${index}-${href}`} href={href} className={inlineLinkStyles}>
          {label}
        </Link>,
      );
    } else {
      nodes.push(
        <a
          key={`${index}-${href}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={inlineLinkStyles}
        >
          {label}
        </a>,
      );
    }
    lastIndex = index + full.length;
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

export interface BlogArticleProps {
  post: BlogPost;
  relatedPosts: BlogPost[];
}

export function BlogArticle({ post, relatedPosts }: BlogArticleProps) {
  const published = formatDate(post.publishedAt);
  const updated =
    post.updatedAt && post.updatedAt !== post.publishedAt
      ? formatDate(post.updatedAt)
      : null;

  return (
    <>
      <article className="mx-auto w-full max-w-6xl px-6 pt-10 sm:pt-12">
        <div className="max-w-3xl">
          <BackLink href="/blog">All articles</BackLink>
        </div>

        <nav aria-label="Breadcrumb" className="mt-4 max-w-3xl">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-500">
            <li>
              <Link
                href="/"
                className="transition-colors duration-150 hover:text-ink-950"
              >
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="text-ink-300">
              /
            </li>
            <li>
              <Link
                href="/blog"
                className="transition-colors duration-150 hover:text-ink-950"
              >
                Blog
              </Link>
            </li>
            <li aria-hidden="true" className="text-ink-300">
              /
            </li>
            <li aria-current="page" className="text-ink-700">
              {post.title}
            </li>
          </ol>
        </nav>

        <header className="mt-8 max-w-3xl border-b border-ink-200 pb-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[11px] text-ink-500">
            <span className="text-ink-700">{post.category}</span>
            <span>{post.readingTime}</span>
            <span aria-hidden="true" className="text-ink-300">
              ·
            </span>
            <time dateTime={post.publishedAt} className="tabular-nums">
              {published}
            </time>
            {updated ? (
              <>
                <span aria-hidden="true" className="text-ink-300">
                  ·
                </span>
                <span className="tabular-nums">Updated {updated}</span>
              </>
            ) : null}
          </div>
          <h1 className="mt-5 text-3xl leading-[1.1] font-semibold tracking-[-0.02em] text-ink-950 sm:text-4xl lg:text-[2.75rem]">
            {post.title}
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-ink-600">
            {post.excerpt}
          </p>
          <p className="mt-4 text-sm text-ink-500">By {post.author}</p>
        </header>

        <div className="mt-10 max-w-[68ch] space-y-10">
          {post.sections.map((section, index) => (
            <section
              key={section.heading ?? `section-${index}`}
              className="space-y-4 border-t border-ink-200 pt-8 first:border-t-0 first:pt-0"
            >
              {section.heading ? (
                <h2 className="text-2xl leading-snug font-semibold tracking-[-0.02em] text-ink-950">
                  {section.heading}
                </h2>
              ) : null}

              {section.paragraphs?.map((paragraph, paragraphIndex) => (
                <p
                  key={paragraphIndex}
                  className="text-base leading-7 text-ink-700"
                >
                  {renderInline(paragraph)}
                </p>
              ))}

              {section.bullets ? (
                <ul className="space-y-2.5">
                  {section.bullets.map((item, itemIndex) => (
                    <li
                      key={itemIndex}
                      className="flex items-start gap-3 text-base leading-7 text-ink-700"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-[0.7rem] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                      />
                      <span>{renderInline(item)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {section.numbered ? (
                <ol className="space-y-3">
                  {section.numbered.map((item, itemIndex) => (
                    <li
                      key={itemIndex}
                      className="flex items-start gap-3 text-base leading-7 text-ink-700"
                    >
                      <span
                        aria-hidden="true"
                        className="w-5 shrink-0 font-mono text-sm leading-7 text-ink-500 tabular-nums"
                      >
                        {String(itemIndex + 1).padStart(2, "0")}
                      </span>
                      <span>{renderInline(item)}</span>
                    </li>
                  ))}
                </ol>
              ) : null}

              {section.callout ? (
                <aside className="rounded-r-md border-l-2 border-brand-600 bg-brand-50/60 px-5 py-4 text-[0.98rem] leading-relaxed font-medium text-brand-900 sm:px-6">
                  {renderInline(section.callout)}
                </aside>
              ) : null}
            </section>
          ))}
        </div>

        {post.faqs && post.faqs.length > 0 ? (
          <section
            aria-labelledby="article-faq-heading"
            className="mt-14 max-w-3xl"
          >
            <h2
              id="article-faq-heading"
              className="text-2xl font-semibold tracking-[-0.02em] text-ink-950"
            >
              Frequently asked questions
            </h2>
            <div className="mt-6 divide-y divide-ink-200 border-y border-ink-200 bg-surface">
              {post.faqs.map((faq) => (
                <details key={faq.question} className="group px-1 sm:px-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-[0.97rem] font-medium text-ink-950 marker:hidden [&::-webkit-details-marker]:hidden">
                    <span>{faq.question}</span>
                    <IconPlus
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-ink-400 transition-colors duration-150 group-open:rotate-45 group-open:text-brand-700"
                    />
                  </summary>
                  <p className="pb-4 text-sm leading-relaxed text-ink-600 sm:pr-10">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
        ) : null}
      </article>

      {relatedPosts.length > 0 ? (
        <section
          aria-labelledby="related-heading"
          className="mx-auto w-full max-w-6xl px-6 pt-16 sm:pt-20"
        >
          <h2
            id="related-heading"
            className="text-2xl font-semibold tracking-[-0.02em] text-ink-950 sm:text-3xl"
          >
            Related reading
          </h2>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {relatedPosts.map((related) => (
              <BlogCard key={related.slug} post={related} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
