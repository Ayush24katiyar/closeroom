import { getSiteUrl } from "@/lib/seo/site-url";

export const siteConfig = {
  name: "CloseRoom",
  tagline: "Client documents, collected and closed on time.",
  description:
    "CloseRoom is the client document portal for bookkeepers and tax firms. Collect documents through secure magic links, track every request, and see what is blocking each close at a glance.",
  url: getSiteUrl(),
  /** Placeholder handles — update when real accounts exist. */
  twitterHandle: "@closeroom",
  contactEmail: "hello@closeroom.app",
} as const;

export type SiteConfig = typeof siteConfig;
