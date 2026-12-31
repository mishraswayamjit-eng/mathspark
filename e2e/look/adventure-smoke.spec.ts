import type { Locator, Page, Request } from '@playwright/test';
import { test, expect } from '../fixtures/auth';
import { waitForDataLoad } from '../helpers/wait';
import { freshOpenQuickTestId } from '../helpers/api';
import { TEST_STUDENTS } from '../fixtures/test-students';
import {
  LOOK_COOKIE,
  UNKIND_WORDS,
  canSignIn,
  expectNoSidewaysScroll,
  htmlLook,
  isChooserOn,
  useAdventure,
  watchConsole,
} from './lookHelpers';

// A walk through the app in the Adventure look (`ms_look=world`), as a Grade 5
// child: Home, Learn, a topic page, one practice question, a lesson, a mock test
// (started and left) and Sparky chat (opened, nothing sent). Each step checks
// there is no console error and no sideways scroll.
//
// Skips when LOOK_CHOOSER=off (CI's main job) and when this machine cannot sign a
// child in. Writes kept to what the walk needs: one practice answer, and a quick
// test only if the child has no open one (the open one is reused, and left open).

test.use({ studentProfile: TEST_STUDENTS.student_test_gr5 });

test.describe('Adventure look — a walk through the app', () => {
  // Only `request` here: the signed-in page is made after these skips, so a
  // machine without a sign-in skips instead of failing in the fixture.
  test.beforeEach(async ({ request }) => {
    test.skip(!canSignIn(), 'No sign-in on this machine (needs NEXTAUTH_SECRET or E2E_LOCAL_SIGNUP)');
    test.skip(!(await isChooserOn(request)), 'LOOK_CHOOSER is off: there is no Adventure look');
  });

  /** The checks every step ends with. */
  async function stepIsClean(page: Page, errors: string[]): Promise<void> {
    expect(await htmlLook(page)).toBe('world');
    await expectNoSidewaysScroll(page);
    expect(errors, 'console errors').toEqual([]);
  }

  test('Home: the hero shows a place, with one "What to do next"', async ({ authenticatedPage: page, baseURL }) => {
    await useAdventure(page.context(), baseURL);
    const errors = watchConsole(page);
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const next = page.getByRole('region', { name: 'What to do next' });
    await expect(next).toHaveCount(1, { timeout: 15_000 });
    await expect(next.getByText('Next up for you')).toBeVisible();
    await expect(next.locator('[data-place][data-variant="hero"]')).toHaveCount(1);
    await expect(next.getByRole('link')).toHaveCount(1);
    await stepIsClean(page, errors);
  });

  test('Learn: the sea map leads to the family bands; same topics as Notebook', async ({ authenticatedPage: page, baseURL }) => {
    await useAdventure(page.context(), baseURL);
    const errors = watchConsole(page);
    await page.goto('/learn', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const map = page.getByRole('navigation', { name: 'Topic families' });
    await expect(map).toBeVisible({ timeout: 15_000 });
    const islands = map.locator('a[href^="#fam-"]');
    expect(await islands.count()).toBeGreaterThan(0);
    for (const href of await islands.evaluateAll((els) => els.map((el) => el.getAttribute('href') || ''))) {
      await expect(page.locator(href), `the band for ${href}`).toHaveCount(1);
    }
    const topics = page.locator('a[href^="/topic/"]');
    await expect(topics.first()).toBeVisible({ timeout: 15_000 });
    const inAdventure = await topics.count();
    await stepIsClean(page, errors);

    // The same page in Notebook lists the same number of topics.
    await page.context().addCookies([{ name: LOOK_COOKIE, value: 'notebook', url: baseURL ?? 'http://localhost:3000' }]);
    await page.goto('/learn', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);
    await expect(topics.first()).toBeVisible({ timeout: 15_000 });
    expect(await htmlLook(page)).toBe('notebook');
    expect(await topics.count()).toBe(inAdventure);
  });

  test('A topic page: the stops, and Pick a chapter for Grade 5', async ({ authenticatedPage: page, baseURL }) => {
    await useAdventure(page.context(), baseURL);
    const errors = watchConsole(page);
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { level: 1, name: 'Fractions' })).toBeVisible({ timeout: 15_000 });
    // The stops. The sideways overview of them is drawn from 1180px only
    // (TopicRouteWorld: `hidden min-[1180px]:block`); below that the stops are
    // stacked and the overview stays out of sight by design. Every stop the
    // overview names has its own heading on the page, at every width.
    const overview = page.getByTestId('topic-route-overview');
    await expect(overview).toBeAttached();
    const width = page.viewportSize()?.width ?? 0;
    if (width >= 1180) await expect(overview).toBeVisible();
    else await expect(overview).toBeHidden();
    const stops = await overview
      .locator('a[href^="#stop-"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('href') || ''));
    expect(stops.length, 'stops on this topic').toBeGreaterThan(0);
    for (const href of stops) {
      await expect(page.locator(`h2${href}`), `the stop ${href}`).toBeVisible();
    }
    await expect(page.getByTestId('topic-chapters')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('topic-chapter-all')).toBeVisible();
    await expect(page.getByTestId('topic-group-do')).toBeVisible();
    await stepIsClean(page, errors);
  });

  test('Practice: a miss gets kind words', async ({ authenticatedPage: page, baseURL }) => {
    await useAdventure(page.context(), baseURL);
    test.setTimeout(120_000);
    const errors = watchConsole(page);
    const served = watchQuestions(page);
    await openSession(page);
    const first = await shownQuestion(page, served);
    test.skip(!!first.interactionType, 'The first question is a tap or drag question: it has no second go');

    await option(page, LETTERS.find((l) => l !== first.correctAnswer) as Letter).click();
    const nudge = page.getByRole('status').filter({ hasText: 'Try again: tap a different answer.' });
    await expect(nudge).toBeVisible({ timeout: 10_000 });
    await expect(nudge).toContainText(/not quite/i);
    const shown = await page.locator('main').innerText();
    expect(shown.match(UNKIND_WORDS)?.[0] ?? null).toBeNull();
    await stepIsClean(page, errors);
  });

  test('A lesson opens ("Explain it to me", Living Maths)', async ({ authenticatedPage: page, baseURL }) => {
    await useAdventure(page.context(), baseURL);
    const errors = watchConsole(page);
    await page.goto('/learn/living', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);
    // Each topic row on the Living Maths home (LivingHome.tsx, as in e2e/learn/learn-index.spec.ts).
    const firstLesson = page.locator('[data-testid="living-topic"] a[href^="/learn/living/"]').first();
    await expect(firstLesson).toBeVisible({ timeout: 15_000 });
    await firstLesson.click();
    await page.waitForURL(/\/learn\/living\/[^/]+$/, { timeout: 15_000 });
    await expect(page.getByRole('link', { name: 'Back to Living Maths' })).toBeVisible({ timeout: 15_000 });
    await stepIsClean(page, errors);
  });

  test('A mock test starts and is left', async ({ authenticatedPage: page, baseURL }) => {
    await useAdventure(page.context(), baseURL);
    test.setTimeout(120_000);
    const errors = watchConsole(page);
    const testId = await freshOpenQuickTestId(page);
    await page.goto(`/test/${testId}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: 'Exit test' })).toBeVisible({ timeout: 60_000 });
    // Mock tests are calm in both looks (design/PLAYFUL-WORLD-BUILD-PLAN.md, decision 4:
    // no scenes, no Sparky, no decoration). They are not forced into Notebook: the
    // test screens have their own calm Adventure dress (commit 44e6d9e).
    expect(await htmlLook(page)).toBe('world');
    await expect(page.locator('[data-place]:visible'), 'a scene on a running test').toHaveCount(0);
    await expect(page.getByRole('img', { name: /^Sparky\b/ }), 'Sparky on a running test').toHaveCount(0);
    await expectNoSidewaysScroll(page);
    // Left without ending it: the open test is reused by the next run.
    await page.goto('/test', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Tests', exact: true })).toBeVisible({ timeout: 15_000 });
    await stepIsClean(page, errors);
  });

  test('Sparky chat opens (nothing sent)', async ({ authenticatedPage: page, baseURL }) => {
    await useAdventure(page.context(), baseURL);
    const errors = watchConsole(page);
    let sent = 0;
    await page.route('**/api/chat', (route) => {
      if (route.request().method() === 'POST') sent++;
      return route.continue();
    });
    await page.goto('/chat', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Getting ready…')).toBeHidden({ timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'Sparky' })).toBeVisible();
    await expect(page.getByLabel('Message to Sparky')).toBeVisible();
    await stepIsClean(page, errors);
    expect(sent).toBe(0);
  });
});

// ─── Practice helpers (as in e2e/practice/topic-practice.spec.ts) ───────────

const SESSION_PATH = '/practice/ch01-05';
const LETTERS = ['A', 'B', 'C', 'D'] as const;
type Letter = (typeof LETTERS)[number];

interface ServedQuestion {
  id: string;
  questionText: string;
  correctAnswer: Letter;
  interactionType?: string | null;
}

function watchQuestions(page: Page): ServedQuestion[] {
  const served: ServedQuestion[] = [];
  page.on('response', (res) => {
    if (!/\/api\/questions\/next\?/.test(res.url()) || !res.ok()) return;
    res
      .json()
      .then((q: ServedQuestion) => { if (q && typeof q.id === 'string') served.push(q); })
      .catch(() => { /* the page moved on before the body was read */ });
  });
  return served;
}

async function shownQuestion(page: Page, served: ServedQuestion[]): Promise<ServedQuestion> {
  let found: ServedQuestion | undefined;
  await expect(async () => {
    found = undefined;
    for (const q of served.slice().reverse()) {
      const words = q.questionText.trim().slice(0, 40);
      if (words && (await page.getByText(words, { exact: false }).first().isVisible())) { found = q; break; }
    }
    expect(found, 'a served question is on screen').toBeTruthy();
  }).toPass({ timeout: 30_000 });
  return found!;
}

function option(page: Page, letter: Letter): Locator {
  return page
    .locator('button')
    .filter({ has: page.locator('span', { hasText: new RegExp(`^${letter}$`) }) })
    .first();
}

async function openSession(page: Page): Promise<void> {
  const boot = /\/api\/(usage\/check|topics|questions\/next)(\?|$)/;
  let inFlight = 0;
  const started = (r: Request): void => { if (boot.test(r.url())) inFlight++; };
  const ended = (r: Request): void => { if (boot.test(r.url())) inFlight--; };
  page.on('request', started);
  page.on('requestfinished', ended);
  page.on('requestfailed', ended);

  await page.goto(SESSION_PATH, { waitUntil: 'domcontentloaded' });
  const inSession = page.getByRole('button', { name: 'Back to practice' });
  const introButton = page
    .getByRole('button', { name: /Maybe/ })
    .or(page.getByRole('button', { name: 'Start', exact: true }));

  await expect(introButton.or(inSession).first()).toBeVisible({ timeout: 45_000 });
  await expect.poll(() => inFlight, { timeout: 30_000 }).toBe(0);
  page.off('request', started);
  page.off('requestfinished', ended);
  page.off('requestfailed', ended);

  await expect(async () => {
    if (!(await inSession.isVisible())) {
      await introButton.first().click({ timeout: 3_000 }).catch(() => { /* the intro has gone */ });
    }
    await expect(inSession).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 45_000 });
}
