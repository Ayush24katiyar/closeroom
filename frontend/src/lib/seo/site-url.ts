const DEFAULT_SITE_URL = "http://localhost:3000";

/**
 * Normalized public site origin (plus any base path) from
 * NEXT_PUBLIC_SITE_URL, with trailing slashes stripped. Falls back to
 * http://localhost:3000 when unset or malformed.
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return DEFAULT_SITE_URL;

  try {
    const url = new URL(raw);
    const pathname = url.pathname.replace(/\/+$/, "");
    return `${url.origin}${pathname}`;
  } catch {
    return DEFAULT_SITE_URL;
  }
}
