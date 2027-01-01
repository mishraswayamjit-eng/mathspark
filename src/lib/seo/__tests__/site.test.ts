/**
 * Indexing, canonical links, robots.txt, the sitemap and structured data
 * (src/lib/seo/site.ts, src/app/robots.ts, src/app/sitemap.ts).
 *
 * Three deployments matter: production with the public origin set (indexable),
 * production without it (today: the live vercel.app address, never guessed), and
 * preview or local builds (never indexed, nothing crawled).
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/siteUrl';
import {
  AI_TRAINING_CRAWLERS,
  CRAWLABLE_NOINDEX_PATHS,
  TRAINING_CRAWLER_AGENTS,
  PRIVATE_PATHS,
  SHARE_IMAGE,
  buildRobots,
  buildSitemap,
  canonicalUrl,
  parsePublicOrigin,
  publishedPageMetadata,
  publishedRoutes,
  rootRobots,
  seoConfig,
  serializeJsonLd,
  siteJsonLd,
  type SeoConfig,
} from '../site';

const ROOT = process.cwd();
const ORIGIN = 'https://www.example-maths.in';

const PROD: SeoConfig = seoConfig({ VERCEL_ENV: 'production', NEXT_PUBLIC_SITE_URL: ORIGIN });
const PROD_NO_ORIGIN: SeoConfig = seoConfig({ VERCEL_ENV: 'production' });
const PREVIEW: SeoConfig = seoConfig({ VERCEL_ENV: 'preview', NEXT_PUBLIC_SITE_URL: ORIGIN });
const LOCAL: SeoConfig = seoConfig({ NEXT_PUBLIC_SITE_URL: ORIGIN });

type Rule = { userAgent?: string | string[]; allow?: string | string[]; disallow?: string | string[] };
const rulesOf = (r: MetadataRoute.Robots): Rule[] => (Array.isArray(r.rules) ? r.rules : [r.rules]);
const list = (v: string | string[] | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const ruleFor = (r: MetadataRoute.Robots, agent: string) => rulesOf(r).find((x) => list(x.userAgent).indexOf(agent) !== -1);

/** Robots prefix matching (what crawlers do with a Disallow line). */
const blockedBy = (p: string, prefixes: readonly string[]) => prefixes.filter((d) => p.startsWith(d));

describe('the public origin setting', () => {
  it('accepts an https origin on a public host, with or without a trailing slash', () => {
    expect(parsePublicOrigin('https://www.example-maths.in')).toBe('https://www.example-maths.in');
    expect(parsePublicOrigin('https://www.example-maths.in/')).toBe('https://www.example-maths.in');
    expect(parsePublicOrigin('  https://WWW.Example-Maths.IN  ')).toBe('https://www.example-maths.in');
    expect(parsePublicOrigin('https://example.co.in:443')).toBe('https://example.co.in');
    // The live address today is a vercel.app host: allowed when the owner sets it on purpose.
    expect(parsePublicOrigin('https://mathspark-five.vercel.app')).toBe('https://mathspark-five.vercel.app');
  });

  it.each([
    [undefined],
    [''],
    ['   '],
    ['example.com'],
    ['//example.com'],
    ['http://example.com'],
    ['ftp://example.com'],
    ['https://example.com/app'],
    ['https://example.com/?a=1'],
    ['https://example.com/?'],
    ['https://example.com/#top'],
    ['https://example.com:8443'],
    ['https://user:pass@example.com'],
    ['https://localhost'],
    ['https://localhost:3000'],
    ['https://app.localhost'],
    ['https://127.0.0.1'],
    ['https://[::1]'],
    ['https://intranet'],
    ['https://mathspark.local'],
    ['https://mathspark.test'],
    ['https://example.com.'],
    ['not a url'],
  ])('refuses %j', (raw) => {
    expect(parsePublicOrigin(raw)).toBeNull();
  });

  it("refuses this deployment's own Vercel host (per-deployment and preview addresses)", () => {
    const env = { VERCEL_URL: 'mathspark-abc123-team.vercel.app', VERCEL_BRANCH_URL: 'mathspark-git-feature-team.vercel.app' };
    expect(parsePublicOrigin('https://mathspark-abc123-team.vercel.app', env)).toBeNull();
    expect(parsePublicOrigin('https://mathspark-git-feature-team.vercel.app', env)).toBeNull();
    expect(parsePublicOrigin('https://www.example-maths.in', env)).toBe('https://www.example-maths.in');
  });

  it('only a production deployment with a valid origin is indexable', () => {
    expect(PROD).toEqual({ origin: ORIGIN, production: true, indexable: true });
    expect(PROD_NO_ORIGIN).toEqual({ origin: null, production: true, indexable: false });
    expect(PREVIEW).toEqual({ origin: ORIGIN, production: false, indexable: false });
    expect(LOCAL).toEqual({ origin: ORIGIN, production: false, indexable: false });
    expect(seoConfig({ VERCEL_ENV: 'production', NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' }).indexable).toBe(false);
    expect(seoConfig({ VERCEL_ENV: 'development', NEXT_PUBLIC_SITE_URL: ORIGIN }).indexable).toBe(false);
  });

  it('never reads the older app-address setting (NEXT_PUBLIC_APP_URL) for indexing', () => {
    expect(seoConfig({ VERCEL_ENV: 'production', NEXT_PUBLIC_APP_URL: ORIGIN }).origin).toBeNull();
  });
});

describe('the published routes', () => {
  it('are the front page, plus /pricing only while the monetization switch shows it', () => {
    expect(publishedRoutes(false).map((r) => r.path)).toEqual(['/']);
    expect(publishedRoutes(true).map((r) => r.path)).toEqual(['/', '/pricing']);
  });

  it('are never auth, onboarding, the app, APIs or /dev, and no robots rule blocks them', () => {
    for (const on of [false, true]) {
      for (const r of publishedRoutes(on)) {
        expect(blockedBy(r.path, PRIVATE_PATHS)).toEqual([]);
        expect(CRAWLABLE_NOINDEX_PATHS.some((p) => r.path.startsWith(p))).toBe(false);
        expect(r.path).not.toMatch(/^\/(api|dev|auth|start|student)(\/|$)/);
      }
    }
  });

  it('every top-level page folder of the app is either blocked or crawlable-but-noindex', () => {
    const appDir = path.join(ROOT, 'src/app/(app)');
    const folders = readdirSync(appDir).filter((n) => statSync(path.join(appDir, n)).isDirectory());
    expect(folders.length).toBeGreaterThan(10);
    for (const f of folders) {
      const p = `/${f}`;
      const covered = blockedBy(`${p}/`, PRIVATE_PATHS).length > 0 || CRAWLABLE_NOINDEX_PATHS.indexOf(p) !== -1;
      expect(covered, `${p} is in neither PRIVATE_PATHS nor CRAWLABLE_NOINDEX_PATHS`).toBe(true);
    }
  });

  it('every marketing page folder is a published route or the switched-off pricing page', () => {
    const dir = path.join(ROOT, 'src/app/(marketing)');
    const folders = readdirSync(dir).filter((n) => statSync(path.join(dir, n)).isDirectory());
    for (const f of folders) expect(publishedRoutes(true).map((r) => r.path)).toContain(`/${f}`);
  });
});

describe('robots.txt', () => {
  it('production: ordinary crawlers and OAI-SearchBot may fetch public pages, not the app, APIs or /dev', () => {
    const robots = buildRobots(PROD);
    for (const agent of ['*', 'OAI-SearchBot']) {
      const rule = ruleFor(robots, agent);
      expect(rule, agent).toBeDefined();
      expect(list(rule!.allow)).toEqual(['/']);
      const disallow = list(rule!.disallow);
      for (const p of ['/api/', '/dev', '/home', '/practice', '/parent', '/profile']) expect(disallow).toContain(p);
      expect(disallow).not.toContain('/');
    }
    expect(robots.sitemap).toBe(`${ORIGIN}/sitemap.xml`);
  });

  it('AI training crawlers: undecided by default (no line names them), one setting to allow or block', () => {
    for (const agent of TRAINING_CRAWLER_AGENTS) {
      expect(ruleFor(buildRobots(PROD), agent)).toBeUndefined();
      expect(list(ruleFor(buildRobots(PROD, 'block'), agent)!.disallow)).toEqual(['/']);
      expect(list(ruleFor(buildRobots(PROD, 'allow'), agent)!.allow)).toEqual(['/']);
    }
    expect(AI_TRAINING_CRAWLERS).toBe('undecided');
    expect(TRAINING_CRAWLER_AGENTS).toContain('GPTBot');
    // The setting never touches the search crawlers.
    expect(list(ruleFor(buildRobots(PROD, 'block'), 'OAI-SearchBot')!.allow)).toEqual(['/']);
    expect(list(ruleFor(buildRobots(PROD, 'block'), '*')!.allow)).toEqual(['/']);
  });

  it('production without the origin: the same rules (so pages are crawled and their noindex is seen), no sitemap line', () => {
    const robots = buildRobots(PROD_NO_ORIGIN);
    expect(list(ruleFor(robots, '*')!.allow)).toEqual(['/']);
    expect(robots.sitemap).toBeUndefined();
  });

  it('preview and local builds: nothing is crawled, no sitemap line', () => {
    for (const cfg of [PREVIEW, LOCAL]) {
      const robots = buildRobots(cfg);
      expect(rulesOf(robots)).toEqual([{ userAgent: '*', disallow: '/' }]);
      expect(robots.sitemap).toBeUndefined();
    }
  });
});

describe('sitemap.xml', () => {
  it('production with the origin: exactly the published routes, absolute, no lastmod', () => {
    const map = buildSitemap(PROD, publishedRoutes(true));
    expect(map).toEqual([{ url: ORIGIN }, { url: `${ORIGIN}/pricing` }]);
    expect(buildSitemap(PROD, publishedRoutes(false))).toEqual([{ url: ORIGIN }]);
  });

  it('is empty without the origin, in preview and locally', () => {
    for (const cfg of [PROD_NO_ORIGIN, PREVIEW, LOCAL]) expect(buildSitemap(cfg, publishedRoutes(true))).toEqual([]);
  });

  it('never lists /dev, /api, sign-in, onboarding or app pages', () => {
    const urls = buildSitemap(PROD, publishedRoutes(true)).map((e) => new URL(e.url).pathname);
    for (const u of urls) {
      expect(blockedBy(u, PRIVATE_PATHS)).toEqual([]);
      expect(u).not.toMatch(/^\/(api|dev|auth|start|student|home|practice|parent)(\/|$)/);
    }
  });

  it('the sitemap and robots routes use the shared builders with this deployment\'s settings', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', ORIGIN);
    const sitemap = (await import('@/app/sitemap')).default;
    const robots = (await import('@/app/robots')).default;
    expect(sitemap()).toEqual(buildSitemap(PROD));
    expect(robots()).toEqual(buildRobots(PROD));
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(sitemap()).toEqual([]);
    expect(rulesOf(robots())).toEqual([{ userAgent: '*', disallow: '/' }]);
  });
});

describe('page metadata', () => {
  afterEach(() => vi.unstubAllEnvs());

  const words = { title: 'A page | MathSpark', description: 'What the page is.' };

  it('each published route gets exactly one self-referencing canonical, only when the origin is set', () => {
    for (const r of publishedRoutes(true)) {
      const m = publishedPageMetadata(r.path, words, PROD);
      expect(m.alternates).toEqual({ canonical: canonicalUrl(ORIGIN, r.path) });
      expect(new URL(String(m.alternates!.canonical)).pathname).toBe(r.path);
      expect(m.openGraph).toMatchObject({ url: canonicalUrl(ORIGIN, r.path), locale: 'en_IN', siteName: 'MathSpark' });
      expect(m.robots).toEqual({ index: true, follow: true });
      expect(m.title).toEqual({ absolute: words.title });

      const bare = publishedPageMetadata(r.path, words, PROD_NO_ORIGIN);
      expect(bare.alternates).toBeUndefined();
      expect(bare.openGraph).not.toHaveProperty('url');
      expect(bare.robots).toEqual({ index: false, follow: false });

      expect(publishedPageMetadata(r.path, words, PREVIEW).robots).toEqual({ index: false, follow: false });
    }
  });

  it('published pages keep the share image, matching src/app/opengraph-image.tsx', () => {
    const withOrigin = publishedPageMetadata('/', words, PROD);
    const image = { url: `${ORIGIN}/opengraph-image`, width: 1200, height: 630, alt: SHARE_IMAGE.alt, type: 'image/png' };
    expect(withOrigin.openGraph).toMatchObject({ images: [image] });
    expect(withOrigin.twitter).toMatchObject({ images: [{ url: image.url, alt: SHARE_IMAGE.alt }] });
    // Without the origin: the app's own address, never a preview or localhost host.
    const bare = publishedPageMetadata('/', words, PROD_NO_ORIGIN);
    expect(bare.openGraph).toMatchObject({ images: [{ ...image, url: `${SITE_URL}/opengraph-image` }] });
    expect(SITE_URL).toMatch(/^https:\/\//);
    const og = readFileSync(path.join(ROOT, 'src/app/opengraph-image.tsx'), 'utf8');
    expect(og).toContain(`export const alt = '${SHARE_IMAGE.alt}';`);
    expect(og).toContain(`export const size = { width: ${SHARE_IMAGE.width}, height: ${SHARE_IMAGE.height} };`);
    expect(og).toContain(`export const contentType = '${SHARE_IMAGE.type}';`);
  });

  it('the front page canonical is the bare origin; other pages keep their path', () => {
    expect(canonicalUrl(ORIGIN, '/')).toBe(ORIGIN);
    expect(canonicalUrl(ORIGIN, '/pricing')).toBe(`${ORIGIN}/pricing`);
  });

  it('the root layout defaults every page to noindex and sets no canonical', () => {
    expect(rootRobots()).toEqual({ index: false, follow: false });
    const src = readFileSync(path.join(ROOT, 'src/app/layout.tsx'), 'utf8');
    expect(src).toContain('robots: rootRobots()');
    expect(src).not.toMatch(/alternates|canonical/);
  });

  it('only the published pages set a canonical, each with its own path', () => {
    const owners: Record<string, string> = {
      '/': 'src/app/(marketing)/page.tsx',
      '/pricing': 'src/app/(marketing)/pricing/layout.tsx',
    };
    for (const r of publishedRoutes(true)) {
      const src = readFileSync(path.join(ROOT, owners[r.path]), 'utf8');
      expect(src, owners[r.path]).toContain(`publishedPageMetadata('${r.path}'`);
    }
    // Nowhere else under src/app names a canonical or alternates (a layout's would be inherited).
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.(tsx?|jsx?)$/.test(name) && /\b(alternates|canonical)\b/.test(readFileSync(full, 'utf8'))) {
          offenders.push(path.relative(ROOT, full).replace(/\\/g, '/'));
        }
      }
    };
    walk(path.join(ROOT, 'src/app'));
    expect(offenders).toEqual([]);
  });
});

describe('structured data', () => {
  it('WebSite and Organization from verified facts only, and it parses back unchanged', () => {
    const data = siteJsonLd(ORIGIN);
    const parsed = JSON.parse(serializeJsonLd(data));
    expect(parsed).toEqual(data);
    expect(parsed['@context']).toBe('https://schema.org');
    const types = parsed['@graph'].map((n: { '@type': string }) => n['@type']);
    expect(types).toEqual(['WebSite', 'Organization']);
    for (const node of parsed['@graph']) {
      expect(node.url).toBe(ORIGIN);
      expect(node.name).toBe('MathSpark');
      for (const key of ['logo', 'sameAs', 'aggregateRating', 'review', 'offers', 'address', 'founder', 'memberOf']) {
        expect(node).not.toHaveProperty(key);
      }
    }
  });

  it('can never close its script element', () => {
    const tricky = { name: '</script><script>alert(1)</script>', amp: 'a & b', sep: 'x\u2028y\u2029z' };
    const text = serializeJsonLd(tricky);
    expect(text).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(text)).toEqual(tricky);
  });

  it('the front page emits it only when the public origin is set', () => {
    const src = readFileSync(path.join(ROOT, 'src/app/(marketing)/page.tsx'), 'utf8');
    expect(src).toMatch(/seo\.origin\s*\?\s*\(?\s*<script\s+type="application\/ld\+json"/);
    expect(src).toContain('serializeJsonLd(siteJsonLd(seo.origin))');
  });
});
