import { test, expect, publicTest, publicExpect } from '../fixtures/auth';
import { waitForDataLoad } from '../helpers/wait';

/* ────────────────────────────────────────────────────────────────────────────
 * 404 Not Found (src/app/not-found.tsx: "Page not found" and one "Go home" link)
 * ──────────────────────────────────────────────────────────────────────────── */

publicTest.describe('404 Page', () => {
  publicTest('non-existent route shows not-found page', async ({ page }) => {
    const res = await page.goto('/this-route-does-not-exist-12345', { waitUntil: 'domcontentloaded' });
    publicExpect(res?.status()).toBe(404);

    await publicExpect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible({ timeout: 20_000 });
    await publicExpect(page.getByText("Sparky looked everywhere but couldn't find this page.")).toBeVisible();
  });

  publicTest('not-found page has a Go home link that leads home', async ({ page }) => {
    await page.goto('/nonexistent-page-xyz', { waitUntil: 'domcontentloaded' });

    const homeLink = page.getByRole('link', { name: 'Go home' });
    await publicExpect(homeLink).toBeVisible({ timeout: 20_000 });
    await publicExpect(homeLink).toHaveAttribute('href', '/home');

    await homeLink.click();
    // Signed out, /home sends a new visitor on to onboarding
    await page.waitForURL(/\/(home|start)$/, { timeout: 20_000 });
    await publicExpect(page.getByRole('heading', { name: 'Page not found' })).toHaveCount(0);
  });

  publicTest('deeply nested non-existent route shows 404', async ({ page }) => {
    const res = await page.goto('/a/b/c/d/nonexistent', { waitUntil: 'domcontentloaded' });
    publicExpect(res?.status()).toBe(404);
    await publicExpect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible({ timeout: 20_000 });
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Invalid dynamic route params
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Invalid route params', () => {
  test('invalid testId sends the child back to the Tests screen', async ({ authenticatedPage: page }) => {
    // The test page cannot load the test, so it goes back to /test
    await page.goto('/test/invalid-test-id-99999', { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/test$/, { timeout: 60_000 });
    await expect(page.getByRole('heading', { name: 'Tests', exact: true })).toBeVisible({ timeout: 20_000 });
  });

  test('results for an invalid test id send the child back to the Tests screen', async ({ authenticatedPage: page }) => {
    // /test/<id>/results loads the graded test; when that fails it goes back to /test
    await page.goto('/test/invalid-id/results', { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/test$/, { timeout: 60_000 });
    await expect(page.getByRole('heading', { name: 'Tests', exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { name: 'Your results' })).toHaveCount(0);
  });

  // A server failure is not a reason to leave: the test (or its results) says it did not
  // load, with Try again and a way back to Tests, and the child stays where they were.
  for (const path of ['/test/e2e-server-fails', '/test/e2e-server-fails/results']) {
    test(`a server failure on ${path} offers Try again and a way back, without leaving`, async ({ authenticatedPage: page }) => {
      await page.route('**/api/mock-tests/e2e-server-fails', (route) => route.fulfill({ status: 500, body: '{}' }));
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { name: "That didn't load." })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Back to Tests', exact: true })).toHaveAttribute('href', '/test');
      expect(new URL(page.url()).pathname).toBe(path);
    });
  }

  test('invalid learn example ID shows a kind message and a way back', async ({ authenticatedPage: page }) => {
    await page.goto('/learn/examples/nonexistent-example', { waitUntil: 'domcontentloaded' });

    await expect(
      page.getByRole('heading', { name: /^We couldn't find that example/ }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('link', { name: 'See all examples' })).toHaveAttribute('href', '/learn/examples');
    await expect(page.getByRole('link', { name: 'Back to examples' })).toHaveAttribute('href', '/learn/examples');
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Error recovery
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Error recovery — retry buttons', () => {
  test('a load that does not come back says so, and "Try again" asks again', async ({ authenticatedPage: page }) => {
    // The strategies request fails once (a server failure): the kind "That didn't load."
    // state with "Try again", never the "No strategies found." empty state.
    let failNext = true;
    await page.route('**/api/strategies**', (route) => {
      if (failNext) { failNext = false; return route.fulfill({ status: 500, body: '{}' }); }
      return route.continue();
    });
    await page.goto('/learn/strategies', { waitUntil: 'domcontentloaded' });
    const message = page.getByRole('heading', { name: "That didn't load." });
    await expect(message).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'No strategies found.' })).toHaveCount(0);

    // "Try again" asks again in place (no page reload), and the strategies come back
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(message).toHaveCount(0, { timeout: 30_000 });
    await expect(page.locator('li > button[aria-expanded]').first()).toBeVisible({ timeout: 30_000 });
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Pages do not crash with empty/missing data: each one draws its own heading
 * (not its error screen) and throws nothing
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Graceful degradation', () => {
  const authenticatedPages: { route: string; heading: string | RegExp }[] = [
    { route: '/home', heading: /^Good (morning|afternoon|evening), / },
    { route: '/chapters', heading: 'Pick a topic to practise' },
    { route: '/practice', heading: 'Practise' },
    { route: '/progress', heading: 'My progress' },
    { route: '/flashcards', heading: "Sparky's Cards" },
    { route: '/profile', heading: 'My profile' },
    { route: '/leaderboard', heading: 'League' },
    { route: '/chat', heading: /Sparky$/ },
    { route: '/test', heading: 'Tests' },
    { route: '/test/history', heading: 'Test history' },
    { route: '/practice/daily', heading: /Daily Challenge/ },
    { route: '/practice/skill-drill', heading: 'Skill drills' },
    { route: '/learn/examples', heading: 'Sparky explains' },
    { route: '/learn/concept-map', heading: 'Concept map' },
    { route: '/learn/mistakes', heading: 'Mistake patterns' },
    { route: '/learn/strategies', heading: 'Strategy bank' },
    { route: '/learn/stories', heading: 'Maths stories' },
    { route: '/exam-prep/predictor', heading: 'IPM exam predictor' },
    // The loaded report is titled with the child's name; "Report for a parent" is only the skeleton and the error frame
    { route: '/progress/report', heading: /'s report$/ },
  ];

  for (const { route, heading } of authenticatedPages) {
    test(`${route} loads without unhandled errors`, async ({ authenticatedPage: page }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => {
        // Filter out known React hydration errors (expected in prod builds with injected state)
        if (/Minified React error #(418|423|425)/.test(err.message)) return;
        errors.push(err.message);
      });

      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await waitForDataLoad(page);

      // Checked after the data has loaded: a loading skeleton can carry the same
      // header, but a crash replaces the whole page with its error screen
      await expect(
        page.getByRole('heading', { level: 1, name: heading, exact: typeof heading === 'string' }).first(),
      ).toBeVisible({ timeout: 30_000 });

      expect(errors).toHaveLength(0);
    });
  }
});
