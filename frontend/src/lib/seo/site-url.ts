const DEFAULT_SITE_URL = "http://localhost:3000";

function defaultSiteUrl(): string {
  const vercelHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim();
  if (vercelHost) {
    const host = vercelHost
      .replace(/^https?:\/\//i, "")
      .replace(/\/+$/, "");
    return `https://${host}`;
  }
  return DEFAULT_SITE_URL;
}

/**
 * Normalized public site origin (plus any base path) from
 * NEXT_PUBLIC_SITE_URL, with trailing slashes stripped. Falls back to the
 * Vercel deployment host when present, else http://localhost:3000, when unset
 * or malformed.
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return defaultSiteUrl();

  try {
    const url = new URL(raw);
    const pathname = url.pathname.replace(/\/+$/, "");
    return `${url.origin}${pathname}`;
  } catch {
    return defaultSiteUrl();
  }
}
