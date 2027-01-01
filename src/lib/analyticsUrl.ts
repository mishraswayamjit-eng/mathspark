// What Vercel Analytics may see of a page address. Pages under /auth/ carry
// one-time secrets in the query string (reset, parent link, unsubscribe and
// the email-confirm link), so their query string is dropped before sending.

/** The URL to report: unchanged, or without its query string and hash under /auth/. */
export function analyticsSafeUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    // Not an absolute URL: keep only the path part, to be safe.
    return url.split(/[?#]/)[0];
  }
  if (parsed.pathname !== '/auth' && !parsed.pathname.startsWith('/auth/')) return url;
  return `${parsed.origin}${parsed.pathname}`;
}
