import { expect, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';

// Shared pieces for the look tests (the Notebook and Adventure looks; in code the
// second look is `world`). See src/lib/look/ and design/PLAYFUL-WORLD-BUILD-PLAN.md.
//
// The look chooser is on unless LOOK_CHOOSER=off (a kill switch; unset means on).
// CI's main E2E job pins it off, so the whole suite tests Notebook as before; the
// `e2e-adventure` job builds with it unset (the production default) and runs
// e2e/look. Every test here asks the server which state it is in and skips itself
// when it does not apply. Nothing here writes to the database.

export const LOOK_COOKIE = 'ms_look';

/** Words a child must never read (CLAUDE.md, kind wording). */
export const UNKIND_WORDS = /\b(Wrong|Incorrect|Failed|Error)\b/;

let chooserState: boolean | null = null;

/**
 * Is the chooser on in the server under test (LOOK_CHOOSER unset or anything but
 * "off")? Asks POST /api/look with an empty body: with the switch off it answers
 * 503 and sets nothing; with it on the body is refused (400) and nothing is set
 * either. The answer is kept for the run.
 */
export async function isChooserOn(request: APIRequestContext): Promise<boolean> {
  if (chooserState !== null) return chooserState;
  const res = await request.post('/api/look', { data: {} });
  chooserState = res.status() !== 503;
  return chooserState;
}

/** True when the signed-in fixture can sign a child in (CI, or local sign-up against the dev database). */
export function canSignIn(): boolean {
  return !!process.env.NEXTAUTH_SECRET || process.env.E2E_LOCAL_SIGNUP === '1';
}

/** Give this browser the Adventure look (only works while the chooser is on). */
export async function useAdventure(context: BrowserContext, baseURL: string | undefined): Promise<void> {
  await context.addCookies([
    { name: LOOK_COOKIE, value: 'world', url: baseURL ?? 'http://localhost:3000', sameSite: 'Lax', httpOnly: false },
  ]);
}

/** The look the page draws: the attribute on <html> (null while the chooser is off). */
export async function htmlLook(page: Page): Promise<string | null> {
  return page.evaluate(() => document.documentElement.getAttribute('data-look'));
}

/** The one console message Vercel Analytics gives in a production build served off Vercel. */
const VERCEL_INSIGHTS_OFF_VERCEL =
  /^Refused to execute script from 'http:\/\/localhost:\d+\/_vercel\/insights\/script\.js' because its MIME type \('text\/html'\) is not executable/;

/**
 * Collects console errors and uncaught page errors from now on. Known noise from
 * a development server (React's dev warnings are `console.error` too) and from
 * Vercel Analytics off Vercel is kept out.
 */
export function watchConsole(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    // A request the test itself refused or the server answered "not found" is not a page fault.
    if (/Failed to load resource/.test(text)) return;
    // Vercel Analytics loads a debug script on a development server only, and the
    // app's own Content-Security-Policy blocks it there. Not a page fault.
    if (/va\.vercel-scripts\.com/.test(text)) return;
    // In a production build off Vercel (CI: `npm start`), Vercel Analytics asks this
    // server for its script at /_vercel/insights/script.js, which only Vercel serves;
    // the 404 page comes back as HTML and the browser refuses to run it. Not a page
    // fault. Only this one script and this one refusal are left out.
    if (VERCEL_INSIGHTS_OFF_VERCEL.test(text)) return;
    errors.push(text);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

/** No sideways scroll: the page is no wider than the window. */
export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'the page scrolls sideways').toBeLessThanOrEqual(1);
}

/**
 * The visible text of `main` (or the body) contains none of the unkind words.
 * `skipLines` leaves out whole lines that are not for children (a story page's
 * own captions, such as "Error screen (home)").
 */
export async function expectKindWording(page: Page, skipLines?: RegExp): Promise<void> {
  const text = await page.evaluate(() => {
    const root = document.querySelector('main') ?? document.body;
    return (root as HTMLElement).innerText;
  });
  const lines = text.split('\n').filter((line) => !(skipLines && skipLines.test(line.trim())));
  const hit = lines.join('\n').match(UNKIND_WORDS);
  expect(hit ? hit[0] : null, 'a child-facing word that is never used').toBeNull();
}

/**
 * Answer every /api call in this page with "not found", except the grown-up
 * session check (next-auth), which gets "nobody signed in" as it would with no
 * session. For story pages and other screens tested without a database.
 */
export async function noDatabase(page: Page): Promise<void> {
  await page.route('**/api/**', (route) =>
    /\/api\/auth\/session/.test(route.request().url())
      ? route.fulfill({ status: 200, json: {} })
      : route.fulfill({ status: 404, json: {} }),
  );
}

/** After `load`, give client components a moment to settle (no database: `networkidle` never settles). */
export async function settle(page: Page, ms = 600): Promise<void> {
  await page.waitForLoadState('load');
  await page.waitForTimeout(ms);
}
