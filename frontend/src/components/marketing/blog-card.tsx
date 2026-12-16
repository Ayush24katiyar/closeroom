import Link from "next/link";
import { IconArrowRight } from "@/components/ui/icons";
import type { BlogPost } from "@/content/blog/posts";
import { formatDate } from "@/lib/utils";

export interface BlogCardProps {
  post: BlogPost;
}

export function BlogCard({ post }: BlogCardProps) {
  return (
    <article className="group relative flex h-full flex-col rounded-2xl border border-ink-100 bg-surface p-6 shadow-card transition-colors hover:border-brand-200">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-medium text-brand-700">
          {post.category}
        </span>
        <span className="text-ink-400" aria-hidden="true">
          ·
        </span>
        <span className="text-ink-500">{post.readingTime}</span>
      </div>

      <h3 className="mt-4 text-lg leading-snug font-semibold tracking-tight text-ink-950">
        <Link
          href={`/blog/${post.slug}`}
          className="rounded-sm after:absolute after:inset-0 after:rounded-2xl hover:text-brand-800 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-600"
        >
          {post.title}
        </Link>
      </h3>

      <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-600">
        {post.excerpt}
      </p>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-ink-100 pt-4 text-xs text-ink-500">
        <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
        <span
          aria-hidden="true"
          className="inline-flex items-center gap-1 font-medium text-brand-700"
        >
          Read article
          <IconArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </article>
  );
}
