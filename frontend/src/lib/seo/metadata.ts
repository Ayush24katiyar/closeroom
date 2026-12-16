import type { Metadata } from "next";
import { siteConfig } from "@/lib/site";
import { getSiteUrl } from "@/lib/seo/site-url";

export interface PageMetadataOptions {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  /** Skip the root "%s | CloseRoom" title template (used by the home page). */
  absoluteTitle?: boolean;
}

/**
 * Shared page metadata for the marketing site: canonical URL, Open Graph and
 * Twitter card. Points at the file-based `app/opengraph-image.tsx` route —
 * Next only injects it automatically when `openGraph` has no explicit images.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  type = "website",
  publishedTime,
  modifiedTime,
  absoluteTitle = false,
}: PageMetadataOptions): Metadata {
  const url = new URL(path, getSiteUrl()).toString();
  const image = {
    url: "/opengraph-image",
    width: 1200,
    height: 630,
    alt: "CloseRoom — Stop chasing clients for documents",
  };
  const social = {
    title,
    description,
    url,
    siteName: siteConfig.name,
    locale: "en_US",
    images: [image],
  };

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    openGraph:
      type === "article"
        ? {
            ...social,
            type: "article",
            ...(publishedTime ? { publishedTime } : {}),
            ...(modifiedTime ? { modifiedTime } : {}),
          }
        : { ...social, type: "website" },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
