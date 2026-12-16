import type { MetadataRoute } from "next";
import { getAllPosts } from "@/content/blog/posts";
import { getSiteUrl } from "@/lib/seo/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const absolute = (path: string) => new URL(path, siteUrl).toString();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: absolute("/"),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: absolute("/features"),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: absolute("/pricing"),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: absolute("/alternatives"),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: absolute("/blog"),
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  const postRoutes: MetadataRoute.Sitemap = getAllPosts().map((post) => ({
    url: absolute(`/blog/${post.slug}`),
    lastModified: post.updatedAt ?? post.publishedAt,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticRoutes, ...postRoutes];
}
