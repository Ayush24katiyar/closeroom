import { siteConfig } from "@/lib/site";
import { getSiteUrl } from "@/lib/seo/site-url";

export interface FaqSchemaItem {
  question: string;
  answer: string;
}

export interface BreadcrumbSchemaItem {
  name: string;
  path: string;
}

export interface ArticleSchemaInput {
  slug: string;
  title: string;
  description: string;
  excerpt?: string;
  publishedAt: string;
  updatedAt?: string;
  author: string;
  category: string;
}

export interface BlogSchemaPost {
  slug: string;
  title: string;
  description: string;
  publishedAt: string;
  updatedAt?: string;
}

const ORGANIZATION_ID = "#organization";
const WEBSITE_ID = "#website";
const SOFTWARE_ID = "#software";

function absoluteUrl(path: string, siteUrl: string): string {
  return new URL(path, siteUrl).toString();
}

function organizationRef(siteUrl: string) {
  return { "@type": "Organization", "@id": `${siteUrl}/${ORGANIZATION_ID}`, name: siteConfig.name };
}

/** Firm behind the product. Emitted once per marketing page via the layout. */
export function organizationSchema() {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteUrl}/${ORGANIZATION_ID}`,
    name: siteConfig.name,
    url: absoluteUrl("/", siteUrl),
    logo: absoluteUrl("/icon.svg", siteUrl),
    description: siteConfig.description,
    email: siteConfig.contactEmail,
  };
}

/** Site-level entity. Emitted once per marketing page via the layout. */
export function websiteSchema() {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/${WEBSITE_ID}`,
    name: siteConfig.name,
    url: absoluteUrl("/", siteUrl),
    description: siteConfig.description,
    inLanguage: "en-US",
    publisher: { "@id": `${siteUrl}/${ORGANIZATION_ID}` },
  };
}

/** Plan catalogue for the product. No aggregateRating — there are no reviews to cite. */
export function softwareApplicationSchema() {
  const siteUrl = getSiteUrl();
  const pricingUrl = absoluteUrl("/pricing", siteUrl);
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${siteUrl}/${SOFTWARE_ID}`,
    name: siteConfig.name,
    url: absoluteUrl("/", siteUrl),
    description:
      "Client document portal for bookkeeping and tax firms: checklist templates, magic-link client uploads, automated reminders, a close-blocking dashboard, review workflow and an audit log.",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "en-US",
    publisher: { ...organizationRef(siteUrl), url: absoluteUrl("/", siteUrl) },
    offers: [
      {
        "@type": "Offer",
        name: "Starter",
        price: "29",
        priceCurrency: "USD",
        url: pricingUrl,
        description:
          "Flat monthly price per firm. Unlimited clients, unlimited document requests, magic-link uploads, automated reminders, close-blocking dashboard, review workflow and audit log.",
      },
      {
        "@type": "Offer",
        name: "Studio",
        price: "49",
        priceCurrency: "USD",
        url: pricingUrl,
        description:
          "Flat monthly price per firm. Everything in Starter plus priority email support and guided onboarding with template setup.",
      },
    ],
  };
}

export function faqPageSchema(faqs: FaqSchemaItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function articleSchema(post: ArticleSchemaInput) {
  const siteUrl = getSiteUrl();
  const url = absoluteUrl(`/blog/${post.slug}`, siteUrl);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    headline: post.title,
    description: post.excerpt ?? post.description,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: post.publishedAt,
    dateModified: post.updatedAt ?? post.publishedAt,
    inLanguage: "en-US",
    articleSection: post.category,
    author: {
      "@type": "Organization",
      name: post.author,
      url: absoluteUrl("/", siteUrl),
    },
    publisher: {
      ...organizationRef(siteUrl),
      logo: { "@type": "ImageObject", url: absoluteUrl("/icon.svg", siteUrl) },
    },
    isPartOf: { "@id": `${siteUrl}/${WEBSITE_ID}` },
  };
}

export function breadcrumbSchema(items: BreadcrumbSchemaItem[]) {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, siteUrl),
    })),
  };
}

export function blogSchema(posts: BlogSchemaPost[]) {
  const siteUrl = getSiteUrl();
  const blogUrl = absoluteUrl("/blog", siteUrl);
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${blogUrl}#blog`,
    name: "CloseRoom Blog",
    description:
      "Practical guides for bookkeeping and tax firms on client document collection, month-end close and keeping requests moving.",
    url: blogUrl,
    inLanguage: "en-US",
    publisher: { "@id": `${siteUrl}/${ORGANIZATION_ID}` },
    blogPost: posts.map((post) => {
      const postUrl = absoluteUrl(`/blog/${post.slug}`, siteUrl);
      return {
        "@type": "BlogPosting",
        "@id": `${postUrl}#article`,
        headline: post.title,
        description: post.description,
        url: postUrl,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt ?? post.publishedAt,
      };
    }),
  };
}
