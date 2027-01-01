import { test, expect, publicTest, publicExpect } from '../fixtures/auth';
import { waitForDataLoad } from '../helpers/wait';
import { MONETIZATION_ENABLED } from '../../src/lib/monetization';

// ─── Helper: collect JS errors during navigation ────────────────────────────

// React hydration errors are common in Next.js production builds and not actionable.
const IGNORED_ERROR_PATTERNS = [
  /Minified React error #425/,  // hydration text mismatch
  /Minified React error #418/,  // hydration expected server HTML
  /Minified React error #423/,  // hydration mismatch
  /Text content does not match/,
];

function isIgnoredError(msg: string): boolean {
  return IGNORED_ERROR_PATTERNS.some((p) => p.test(msg));
}

async function expectNoJSErrors(
  page: import('@playwright/test').Page,
  path: string,
  expectedText: string | RegExp,
) {
  const errors: string[] = [];
  page.on('pageerror', (err) => {
    if (!isIgnoredError(err.message)) errors.push(err.message);
  });

  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await waitForDataLoad(page);

  await expect(page.getByText(expectedText, { exact: false }).first()).toBeVisible({
    timeout: 15_000,
  });
  expect(errors, `JS errors on ${path}`).toHaveLength(0);
}

// ─── Public pages (no auth) ─────────────────────────────────────────────────

publicTest.describe('Public pages', () => {
  publicTest('/ — landing page', async ({ page }) => {
    await expectNoJSErrors(page, '/', 'Try an IPM-style practice question');
  });

  publicTest('/auth/login', async ({ page }) => {
    await expectNoJSErrors(page, '/auth/login', 'Parent sign in');
  });

  publicTest('/auth/register', async ({ page }) => {
    await expectNoJSErrors(page, '/auth/register', 'Create your account');
  });

  publicTest('/auth/forgot-password', async ({ page }) => {
    await expectNoJSErrors(page, '/auth/forgot-password', /forgot|reset|password/i);
  });

  publicTest('/pricing', async ({ page }) => {
    publicTest.skip(!MONETIZATION_ENABLED, 'Monetization is off: no pricing page');
    await expectNoJSErrors(page, '/pricing', /IPM prep/i);
  });

  publicTest('/student/login', async ({ page }) => {
    await expectNoJSErrors(page, '/student/login', 'Student sign in');
  });

  publicTest('/start — onboarding', async ({ page }) => {
    await expectNoJSErrors(page, '/start', "I'm Sparky");
  });
});

// ─── Skip link ──────────────────────────────────────────────────────────────

publicTest.describe('Skip to content', () => {
  publicTest('the front page has a skip link to its one main landmark', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await publicExpect(skip).toHaveAttribute('href', '#main-content');
    await publicExpect(page.locator('main#main-content')).toHaveCount(1);
    await publicExpect(page.getByRole('main')).toHaveCount(1);

    // It is the first thing a keyboard reaches, and it shows when focused
    await page.keyboard.press('Tab');
    await publicExpect(skip).toBeFocused();
    await publicExpect(skip).toBeVisible();
  });

  test('app screens have the skip link and one main landmark', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main-content');
    await expect(page.locator('main#main-content')).toHaveCount(1);
    await expect(page.getByRole('main')).toHaveCount(1);
  });
});

// ─── Authenticated pages ────────────────────────────────────────────────────

test.describe('Authenticated pages', () => {
  test('/home', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/home', /good (morning|afternoon|evening)/i);
  });

  test('/chapters', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/chapters', 'Pick a topic to practise');
  });

  test('/practice', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/practice', 'Pick how you want to practise');
  });

  test('/practice/exam-tips', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/practice/exam-tips', 'Strategy Bank');
  });

  test('/learn', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/learn', 'Pick a topic and see how far you are');
  });

  test('/topic/gr5_fractions', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/topic/gr5_fractions', 'Fractions');
  });

  test('/practice/daily', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/practice/daily', 'Daily Challenge');
  });

  test('/practice/skill-drill', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/practice/skill-drill', 'Skill Drills');
  });

  test('/progress', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/progress', 'My progress');
  });

  test('/progress/report', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/progress/report', /report/i);
  });

  test('/flashcards', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/flashcards', "Sparky's Cards");
  });

  test('/profile', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/profile', 'My profile');
  });

  test('/leaderboard', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/leaderboard', 'League');
  });

  test('/test — mock test hub', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/test', 'Quick test');
  });

  test('/test/history', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/test/history', 'Test History');
  });

  test('/chat', async ({ authenticatedPage: page }) => {
    // The header's line under the title (a bare "Sparky" also matches the hidden rail button)
    await expectNoJSErrors(page, '/chat', 'Maths tutor · Online');
  });

  test('/learn/living', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/learn/living', 'Living Maths');
  });

  test('/learn/concept-map', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/learn/concept-map', 'Concept Map');
  });

  test('/learn/examples', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/learn/examples', 'Sparky Explains');
  });

  test('/learn/stories', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/learn/stories', 'Maths stories');
  });

  test('/learn/mistakes', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/learn/mistakes', 'Mistake Patterns');
  });

  test('/learn/strategies', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/learn/strategies', 'Strategy Bank');
  });

  test('/exam-prep/predictor', async ({ authenticatedPage: page }) => {
    await expectNoJSErrors(page, '/exam-prep/predictor', 'IPM Exam Predictor');
  });
});

// ─── 404 page ───────────────────────────────────────────────────────────────

publicTest('/nonexistent — 404 page', async ({ page }) => {
  await page.goto('/this-page-does-not-exist', { waitUntil: 'domcontentloaded' });
  await publicExpect(page.getByText('Page not found', { exact: false }).first()).toBeVisible();
});
