import type { ReactNode } from "react";
import Link from "next/link";
import { BlogCard } from "@/components/marketing/blog-card";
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
        <nav aria-label="Breadcrumb" className="max-w-3xl">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-500">
            <li>
              <Link href="/" className="rounded-sm transition-colors hover:text-brand-700">
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="text-ink-300">
              /
            </li>
            <li>
              <Link href="/blog" className="rounded-sm transition-colors hover:text-brand-700">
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

        <header className="mt-8 max-w-3xl">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-ink-500">
            <span className="rounded-full bg-brand-50 px-2.5 py-1 font-medium text-brand-700">
              {post.category}
            </span>
            <span>{post.readingTime}</span>
            <span aria-hidden="true" className="text-ink-300">
              ·
            </span>
            <time dateTime={post.publishedAt}>{published}</time>
            {updated ? (
              <>
                <span aria-hidden="true" className="text-ink-300">
                  ·
                </span>
                <span>Updated {updated}</span>
              </>
            ) : null}
          </div>
          <h1 className="mt-5 text-3xl leading-[1.12] font-semibold tracking-tight text-ink-950 sm:text-4xl lg:text-[2.75rem]">
            {post.title}
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-ink-600">
            {post.excerpt}
          </p>
          <p className="mt-4 text-sm text-ink-500">By {post.author}</p>
        </header>

        <div className="mt-10 max-w-3xl space-y-10">
          {post.sections.map((section, index) => (
            <section
              key={section.heading ?? `section-${index}`}
              className="space-y-4"
            >
              {section.heading ? (
                <h2 className="text-2xl leading-snug font-semibold tracking-tight text-ink-950">
                  {section.heading}
                </h2>
              ) : null}

              {section.paragraphs?.map((paragraph, paragraphIndex) => (
                <p
                  key={paragraphIndex}
                  className="text-[1.02rem] leading-[1.8] text-ink-700"
                >
                  {renderInline(paragraph)}
                </p>
              ))}

              {section.bullets ? (
                <ul className="space-y-2.5">
                  {section.bullets.map((item, itemIndex) => (
                    <li
                      key={itemIndex}
                      className="flex items-start gap-3 text-[1.02rem] leading-relaxed text-ink-700"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-[0.62rem] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                      />
                      <span>{renderInline(item)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {section.numbered ? (
                <ol className="space-y-3.5">
                  {section.numbered.map((item, itemIndex) => (
                    <li
                      key={itemIndex}
                      className="flex items-start gap-3 text-[1.02rem] leading-relaxed text-ink-700"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700"
                      >
                        {itemIndex + 1}
                      </span>
                      <span>{renderInline(item)}</span>
                    </li>
                  ))}
                </ol>
              ) : null}

              {section.callout ? (
                <aside className="rounded-2xl border border-brand-100 bg-brand-50/70 px-5 py-4 text-[0.98rem] leading-relaxed font-medium text-brand-900 sm:px-6">
                  {renderInline(section.callout)}
                </aside>
              ) : null}
            </section>
          ))}
        </div>

        {post.faqs && post.faqs.length > 0 ? (
          <section aria-labelledby="article-faq-heading" className="mt-14 max-w-3xl">
            <h2
              id="article-faq-heading"
              className="text-2xl font-semibold tracking-tight text-ink-950"
            >
              Frequently asked questions
            </h2>
            <div className="mt-6 divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-surface shadow-card">
              {post.faqs.map((faq) => (
                <details key={faq.question} className="group px-5 sm:px-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-[0.97rem] font-medium text-ink-950 marker:hidden [&::-webkit-details-marker]:hidden">
                    <span>{faq.question}</span>
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-ink-200 text-ink-500 transition-transform duration-150 group-open:rotate-45 group-open:border-brand-200 group-open:bg-brand-50 group-open:text-brand-700"
                    >
                      <IconPlus className="h-3.5 w-3.5" />
                    </span>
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
            className="text-2xl font-semibold tracking-tight text-ink-950 sm:text-3xl"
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
