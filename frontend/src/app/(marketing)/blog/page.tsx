import type { Metadata } from "next";
import { BlogCard } from "@/components/marketing/blog-card";
import { CtaBand } from "@/components/marketing/cta-band";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { getAllPosts } from "@/content/blog/posts";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { blogSchema, breadcrumbSchema } from "@/lib/seo/schema";

export const metadata: Metadata = buildPageMetadata({
  title: "Blog — Resources for Bookkeeping Firms",
  description:
    "Practical guides for bookkeeping and tax firms on client document checklists, stopping the follow-up chase and running a faster, predictable month-end close.",
  path: "/blog",
});

const breadcrumbs = [
  { name: "Home", path: "/" },
  { name: "Blog", path: "/blog" },
];

export default function BlogPage() {
  const posts = getAllPosts();

  return (
    <>
      <main id="main-content" className="flex-1">
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 right-[-8rem] h-96 w-96 rounded-full bg-brand-100/60 blur-3xl"
          />
          <div className="relative mx-auto w-full max-w-6xl px-6 pt-14 pb-6 sm:pt-20 sm:pb-8">
            <div className="max-w-2xl">
              <Badge tone="brand" className="px-3 py-1 text-xs">
                Blog
              </Badge>
              <h1 className="mt-6 text-4xl leading-[1.1] font-semibold tracking-tight text-ink-950 sm:text-5xl">
                Resources for bookkeeping firms
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-ink-600">
                Practical guides on collecting client documents, running a
                smoother month-end close and keeping requests moving — written
                for small bookkeeping and tax firms, with no fluff.
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="articles-heading"
          className="mx-auto w-full max-w-6xl px-6 pt-8 pb-16 sm:pt-10 sm:pb-20"
        >
          <h2 id="articles-heading" className="sr-only">
            Latest articles
          </h2>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <BlogCard key={post.slug} post={post} />
            ))}
          </div>
        </section>

        <CtaBand />
      </main>
      <JsonLd data={blogSchema(posts)} />
      <JsonLd data={breadcrumbSchema(breadcrumbs)} />
    </>
  );
}
