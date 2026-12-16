import type { Metadata } from "next";
import { BlogCard } from "@/components/marketing/blog-card";
import { CtaBand } from "@/components/marketing/cta-band";
import { MarketingPageHeader } from "@/components/marketing/marketing-page-header";
import { JsonLd } from "@/components/seo/json-ld";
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
        <MarketingPageHeader
          kicker="Blog"
          title="Resources for bookkeeping firms"
        >
          <p>
            Practical guides on collecting client documents, running a smoother
            month-end close and keeping requests moving — written for small
            bookkeeping and tax firms, with no fluff.
          </p>
        </MarketingPageHeader>

        <section
          aria-labelledby="articles-heading"
          className="mx-auto w-full max-w-6xl px-6 py-12 sm:py-16"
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
