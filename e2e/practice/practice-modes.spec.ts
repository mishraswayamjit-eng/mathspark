import { test, expect, publicTest, publicExpect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';

/** The daily challenge has loaded into one of its states: playing, done today, or none today. */
function dailyState(page: Page) {
  return page
    .getByText(/^Question \d+ of \d+$/)
    .or(page.getByRole('heading', { name: "Today's Daily Challenge is done!" }))
    .or(page.getByText(/There is no daily challenge/))
    // Grades 3, 4 and 5: too few of today's bank questions can be served
    .or(page.getByText(/Today's challenge is having a rest/))
    .first();
}

/* ────────────────────────────────────────────────────────────────────────────
 * Daily Challenge — deep
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Daily Challenge — /practice/daily', () => {
  test('shows Daily Challenge heading', async ({ authenticatedPage: page }) => {
    await page.goto('/practice/daily', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    // "Daily Challenge" while playing; "Today's Daily Challenge is done!" once finished.
    await expect(
      page.getByRole('heading', { level: 1, name: /Daily Challenge/ }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('shows a question, the done state, or the no-challenge line', async ({ authenticatedPage: page }) => {
    await page.goto('/practice/daily', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(dailyState(page)).toBeVisible({ timeout: 20_000 });
    // While playing, the question is on screen with its counter
    if (await page.getByText(/^Question \d+ of \d+$/).isVisible()) {
      await expect(page.getByRole('heading', { level: 1, name: 'Daily Challenge', exact: true })).toBeVisible();
    }
  });

  test('answering a question shows feedback', async ({ authenticatedPage: page }) => {
    await page.goto('/practice/daily', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);
    await expect(dailyState(page)).toBeVisible({ timeout: 20_000 });

    // A child who has already finished today's challenge has no question to answer
    test.skip(
      await page.getByRole('heading', { name: "Today's Daily Challenge is done!" }).isVisible(),
      "Today's challenge was already completed by this test child",
    );

    // The answer cards carry their letter (A to D) on a badge
    const optionA = page.locator('button').filter({ has: page.locator('span', { hasText: /^A$/ }) }).first();
    await expect(optionA).toBeVisible({ timeout: 10_000 });
    await optionA.click();

    // Right or not, the answer panel opens with one button to move on, and Ask Sparky beside it
    const actions = page.getByRole('group', { name: 'Question actions' });
    await expect(actions.getByRole('button', { name: /^(Next|Got it|See results)$/ })).toBeVisible({ timeout: 10_000 });
    await expect(actions.getByRole('button', { name: 'Ask Sparky' })).toBeVisible();
    // The answer is locked in: no answer card can be tapped any more (the right
    // one now shows a tick instead of its letter)
    await expect(
      page.locator('button:enabled').filter({ has: page.locator('span', { hasText: /^[A-D]$/ }) }),
    ).toHaveCount(0);
  });

  test('the streak shows', async ({ authenticatedPage: page }) => {
    await page.goto('/practice/daily', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);
    await expect(dailyState(page)).toBeVisible({ timeout: 20_000 });
    test.skip(
      await page.getByText(/There is no daily challenge|Today's challenge is having a rest/).isVisible(),
      'No daily challenge for this grade today, so no streak is shown',
    );

    // The compact counter (phone header) is labelled "<n> day streak"; the full one says "day streak"
    await expect(
      page.getByLabel(/^\d+ day streak$/).or(page.getByText('day streak', { exact: true })).first(),
    ).toBeVisible();
  });
});

publicTest.describe('Daily Challenge — signed out', () => {
  publicTest('the challenge data needs a signed-in child', async ({ request }) => {
    const res = await request.get('/api/daily-challenge-data');
    publicExpect(res.status()).toBe(401);
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Skill Drill — deep
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Skill Drill — /practice/skill-drill', () => {
  test('shows the Skill drills heading', async ({ authenticatedPage: page }) => {
    await page.goto('/practice/skill-drill', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { level: 1, name: 'Skill drills', exact: true })).toBeVisible({ timeout: 15_000 });
  });

  test('shows the topics to drill, grouped under family headings', async ({ authenticatedPage: page }) => {
    await page.goto('/practice/skill-drill', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const topicLinks = page.locator('a[href^="/practice/skill-drill/"]');
    await expect(topicLinks.first()).toBeVisible({ timeout: 15_000 });
    expect(await topicLinks.count()).toBeGreaterThan(0);
    // Each family of topics has its own heading (h2)
    await expect(page.locator('section[aria-labelledby^="drill-family-"] h2').first()).toBeVisible();
  });

  test('clicking a topic opens its drill level', async ({ authenticatedPage: page }) => {
    await page.goto('/practice/skill-drill', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const first = page.locator('a[href^="/practice/skill-drill/"]').first();
    await expect(first).toBeVisible({ timeout: 15_000 });
    const href = (await first.getAttribute('href')) ?? '';
    expect(href).toMatch(/^\/practice\/skill-drill\/[^/]+\/L[1-5]$/);

    await first.click();
    await page.waitForURL(href, { timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * No JS errors across practice modes
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Practice modes — error-free', () => {
  const routes = ['/practice/daily', '/practice/skill-drill', '/test'];

  for (const route of routes) {
    test(`${route} has no JS errors`, async ({ authenticatedPage: page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await waitForDataLoad(page);

      expect(errors).toHaveLength(0);
    });
  }
});
