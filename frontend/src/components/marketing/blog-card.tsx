import Link from "next/link";
import { IconArrowRight } from "@/components/ui/icons";
import type { BlogPost } from "@/content/blog/posts";
import { formatDate } from "@/lib/utils";

export interface BlogCardProps {
  post: BlogPost;
}

export function BlogCard({ post }: BlogCardProps) {
  return (
    <article className="group relative flex h-full flex-col rounded-lg border border-ink-200 bg-surface p-5 transition-colors duration-150 hover:border-ink-300 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-ink-500">
        <span className="text-ink-700">{post.category}</span>
        <span aria-hidden="true" className="text-ink-300">
          ·
        </span>
        <span>{post.readingTime}</span>
      </div>

      <h3 className="mt-3 text-lg leading-snug font-semibold tracking-tight text-ink-950">
        <Link
          href={`/blog/${post.slug}`}
          className="after:absolute after:inset-0 after:rounded-lg hover:text-brand-800 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand-600"
        >
          {post.title}
        </Link>
      </h3>

      <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-600">
        {post.excerpt}
      </p>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-ink-100 pt-4 font-mono text-[11px] text-ink-500">
        <time dateTime={post.publishedAt} className="tabular-nums">
          {formatDate(post.publishedAt)}
        </time>
        <span
          aria-hidden="true"
          className="inline-flex items-center gap-1 font-sans text-xs font-medium text-brand-700"
        >
          Read article
          <IconArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </article>
  );
}
