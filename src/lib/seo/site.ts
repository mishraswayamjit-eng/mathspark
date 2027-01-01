import type { Metadata, MetadataRoute } from 'next';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import { SITE_URL } from '@/lib/siteUrl';

// What search engines and AI search may see: the one place that decides it.
//
//   - The public origin comes from one setting, NEXT_PUBLIC_SITE_URL, accepted only as
//     an absolute https origin on a public host (parsePublicOrigin). It is never worked
//     out from request headers, and there is no default: with the setting absent the site
//     emits no canonical link, an empty sitemap and `noindex` everywhere.
//     (NEXT_PUBLIC_APP_URL / SITE_URL in src/lib/siteUrl.ts is a different thing: the
//     address used in emails and link previews. It always has a value, so it must never
//     decide indexing.)
//   - Only a production deployment can be indexed (VERCEL_ENV=production). Preview and
//     development deployments are always `noindex`, and their robots.txt blocks everything.
//   - Only the pages in publishedRoutes() are indexable: they alone get index/follow, a
//     self-referencing canonical and a sitemap entry. Every other page inherits the root
//     layout's `noindex` (fail-safe: a new page stays out of search until it is listed here).
//
// Server only in practice (reads process.env at call time).

type Env = Record<string, string | undefined>;

export const SITE_NAME = 'MathSpark';

// ── The public origin ─────────────────────────────────────────────────────────

/** Top-level names that never belong to a public site. */
const RESERVED_TLDS = ['localhost', 'local', 'internal', 'test', 'example', 'invalid', 'lan', 'home', 'corp'];

function isPublicHostname(host: string): boolean {
  if (host.length === 0 || host.length > 253) return false;
  if (host.endsWith('.')) return false; // a trailing-dot host is a different string for the same site
  if (/^\d+(\.\d+){3}$/.test(host)) return false; // IPv4 literal
  if (host.startsWith('[')) return false; // IPv6 literal
  const labels = host.split('.');
  if (labels.length < 2) return false; // single-label hosts (localhost, intranet names)
  if (RESERVED_TLDS.indexOf(labels[labels.length - 1]) !== -1) return false;
  return labels.every((l) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(l));
}

/** A host as Vercel reports it in VERCEL_URL / VERCEL_BRANCH_URL (no scheme), lower case. */
function bareHost(value: string | undefined): string | null {
  if (!value) return null;
  const v = value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '');
  return v || null;
}

/**
 * The public origin (`https://host`, no trailing slash), or null when `raw` is not
 * exactly an https origin on a public host: no path, query, fragment, port or
 * credentials; not localhost, an IP address, a reserved name, or this deployment's own
 * Vercel host (VERCEL_URL, VERCEL_BRANCH_URL: those are per-deployment and preview hosts).
 * A trailing slash is accepted and dropped. Never guesses.
 */
export function parsePublicOrigin(raw: string | null | undefined, env: Env = {}): string | null {
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  if (url.port) return null; // ":443" is normalised away by URL; any other port is refused
  if (url.pathname !== '/' || url.search || url.hash) return null;
  // `new URL` drops an empty "?" or "#"; refuse them too, so the setting is exactly an origin.
  if (/[?#]/.test(text)) return null;
  const host = url.hostname.toLowerCase();
  if (!isPublicHostname(host)) return null;
  const deploymentHosts = [bareHost(env.VERCEL_URL), bareHost(env.VERCEL_BRANCH_URL)];
  if (deploymentHosts.indexOf(host) !== -1) return null;
  return `https://${host}`;
}

export interface SeoConfig {
  /** The validated public origin, or null (setting absent or refused). */
  origin: string | null;
  /** VERCEL_ENV is "production". */
  production: boolean;
  /** Pages may be indexed: a production deployment with a valid public origin. */
  indexable: boolean;
}

/** The indexing decision for this deployment. */
export function seoConfig(env: Env = process.env): SeoConfig {
  const production = env.VERCEL_ENV === 'production';
  const origin = parsePublicOrigin(env.NEXT_PUBLIC_SITE_URL, env);
  return { origin, production, indexable: production && origin !== null };
}

/**
 * The absolute address of a published path on the public origin: the one form used by
 * the canonical link, og:url, the sitemap and JSON-LD. The front page is the bare origin
 * (no trailing slash), which is how Next.js prints a canonical for "/".
 */
export function canonicalUrl(origin: string, path: string): string {
  const href = new URL(path, `${origin}/`).href;
  return path === '/' ? href.replace(/\/$/, '') : href;
}

// ── The published routes (the allowlist) ──────────────────────────────────────

export interface PublishedRoute {
  /** The page's path: canonical, public and indexable. */
  path: `/${string}`;
}

/**
 * Every page that may be indexed and listed in the sitemap. Add a page here only when
 * it is public, finished, and its claims are true. /pricing is listed only while the
 * monetization switch shows it (switched off, it sends visitors to the front page).
 * Not here, ever: sign-in and sign-up, onboarding (/start), the app, APIs, /dev, errors.
 */
export function publishedRoutes(monetizationOn: boolean = MONETIZATION_ENABLED): readonly PublishedRoute[] {
  const routes: PublishedRoute[] = [{ path: '/' }];
  if (monetizationOn) routes.push({ path: '/pricing' });
  return routes;
}

/**
 * Paths crawlers are asked not to fetch: APIs, the developer pages and every part of
 * the app behind sign-in. Robots rules match by prefix. src/lib/seo/__tests__ checks
 * that every top-level page folder under src/app/(app) is either here or in
 * CRAWLABLE_NOINDEX_PATHS, and that no published route is caught by one of these.
 */
export const PRIVATE_PATHS: readonly string[] = [
  '/api/',
  '/dev',
  '/home',
  '/chapters',
  '/chat',
  '/dashboard',
  '/exam-prep',
  '/flashcards',
  '/leaderboard',
  '/learn',
  '/parent',
  '/practice',
  '/profile',
  '/progress',
  '/test',
  '/topic',
];

/**
 * Pages linked from the front page that crawlers may fetch but must not index: they
 * carry `noindex` (inherited from the root layout). They are not blocked in robots.txt,
 * because a blocked page's `noindex` is never read and its address could still be listed.
 */
export const CRAWLABLE_NOINDEX_PATHS: readonly string[] = ['/start', '/auth', '/student'];

// ── robots.txt ────────────────────────────────────────────────────────────────

/**
 * CRAWLER POLICY — the one setting for who may fetch the public pages.
 *
 * Search and AI-search/answer crawlers (Googlebot, Bingbot, OAI-SearchBot for ChatGPT
 * search, and every other crawler under `*`) may fetch the public pages, never the app,
 * APIs or /dev.
 *
 * AI_TRAINING_CRAWLERS is an OPEN OWNER DECISION (crawlers that collect pages to train
 * AI models: GPTBot, Google-Extended, CCBot):
 *   'undecided' (default, today's behaviour): no line names them; they follow the `*` rules.
 *   'allow'    : named and allowed the public pages (the same rules as `*`).
 *   'block'    : named and allowed nothing. Search crawlers are unaffected.
 */
export type TrainingCrawlerPolicy = 'undecided' | 'allow' | 'block';
export const AI_TRAINING_CRAWLERS: TrainingCrawlerPolicy = 'undecided';

/** Crawlers that collect pages for AI model training (not search). */
export const TRAINING_CRAWLER_AGENTS: readonly string[] = ['GPTBot', 'Google-Extended', 'CCBot'];

/** Search and AI-search/answer crawlers named in their own group (with the same rules as `*`). */
export const SEARCH_CRAWLER_AGENTS: readonly string[] = ['OAI-SearchBot'];

/** robots.txt for this deployment. */
export function buildRobots(cfg: SeoConfig, training: TrainingCrawlerPolicy = AI_TRAINING_CRAWLERS): MetadataRoute.Robots {
  if (!cfg.production) {
    // Preview, development and local builds: nothing is crawled.
    return { rules: [{ userAgent: '*', disallow: '/' }] };
  }
  const publicRule = { allow: '/', disallow: [...PRIVATE_PATHS] };
  const rules: MetadataRoute.Robots['rules'] = [
    { userAgent: '*', ...publicRule },
    // A crawler named in its own group ignores the `*` group, so the rules are repeated.
    ...SEARCH_CRAWLER_AGENTS.map((agent) => ({ userAgent: agent, ...publicRule })),
  ];
  if (training === 'allow') rules.push({ userAgent: [...TRAINING_CRAWLER_AGENTS], ...publicRule });
  if (training === 'block') rules.push({ userAgent: [...TRAINING_CRAWLER_AGENTS], disallow: '/' });
  return cfg.indexable && cfg.origin ? { rules, sitemap: `${cfg.origin}/sitemap.xml` } : { rules };
}

// ── sitemap.xml ───────────────────────────────────────────────────────────────

/** The sitemap: the published routes on the public origin; empty unless this deployment is indexable. No lastmod (no true date to give). */
export function buildSitemap(cfg: SeoConfig, routes: readonly PublishedRoute[] = publishedRoutes()): MetadataRoute.Sitemap {
  if (!cfg.indexable || !cfg.origin) return [];
  const origin = cfg.origin;
  return routes.map((r) => ({ url: canonicalUrl(origin, r.path) }));
}

// ── Page metadata ─────────────────────────────────────────────────────────────

const NOINDEX = { index: false, follow: false } as const;

/**
 * The share image (src/app/opengraph-image.tsx). A page that sets its own Open Graph
 * object loses the file-based image, so published pages name it here (absolute); the size and alt
 * text must match that file's `size` and `alt` (site.test.ts checks).
 */
export const SHARE_IMAGE = {
  path: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: 'MathSpark — Maths Practice & IPM Prep',
  type: 'image/png',
} as const;

/**
 * The root layout's indexing defaults: every page is `noindex` unless it is a published
 * route (publishedPageMetadata). No canonical here: a canonical set in a layout would be
 * inherited by every page under it.
 */
export function rootRobots(): Metadata['robots'] {
  return NOINDEX;
}

export interface PageWords {
  /** The whole title, brand included once (not passed through the "| MathSpark" template). */
  title: string;
  description: string;
}

/**
 * Metadata for a published route: its title and description, exactly one
 * self-referencing canonical (only when the public origin is set), index/follow only
 * when this deployment is indexable, and matching Open Graph and Twitter words. The
 * share image comes from src/app/opengraph-image.tsx.
 */
export function publishedPageMetadata(
  path: PublishedRoute['path'],
  words: PageWords,
  cfg: SeoConfig = seoConfig(),
): Metadata {
  const url = cfg.origin ? canonicalUrl(cfg.origin, path) : null;
  // Absolute, so Next.js never puts a preview or localhost address on it: the public
  // origin when set, else the app's own address (SITE_URL), as the root layout does.
  const image = `${cfg.origin ?? SITE_URL}${SHARE_IMAGE.path}`;
  return {
    title: { absolute: words.title },
    description: words.description,
    ...(url ? { alternates: { canonical: url } } : {}),
    robots: cfg.indexable ? { index: true, follow: true } : NOINDEX,
    openGraph: {
      type: 'website',
      locale: 'en_IN',
      siteName: SITE_NAME,
      title: words.title,
      description: words.description,
      ...(url ? { url } : {}),
      images: [{ url: image, width: SHARE_IMAGE.width, height: SHARE_IMAGE.height, alt: SHARE_IMAGE.alt, type: SHARE_IMAGE.type }],
    },
    twitter: {
      card: 'summary_large_image',
      title: words.title,
      description: words.description,
      images: [{ url: image, alt: SHARE_IMAGE.alt }],
    },
  };
}

// ── Structured data ───────────────────────────────────────────────────────────

/**
 * WebSite and Organization, from verified facts only: the name and the public address.
 * No logo, social profiles, reviews, prices or affiliations (none is verified). Emit it
 * only when the public origin is set.
 */
export function siteJsonLd(origin: string): Record<string, unknown> {
  const home = canonicalUrl(origin, '/');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${home}#website`,
        url: home,
        name: SITE_NAME,
        inLanguage: 'en-IN',
        publisher: { '@id': `${home}#organization` },
      },
      {
        '@type': 'Organization',
        '@id': `${home}#organization`,
        name: SITE_NAME,
        url: home,
      },
    ],
  };
}

/**
 * JSON for a `<script type="application/ld+json">`: characters that could end the script
 * element or be read as markup (`<`, `>`, `&`) and the two JavaScript line separators are
 * written as \u escapes, so the text can never close the tag. JSON.parse reads it back unchanged.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
