import { test, expect, publicTest, publicExpect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';
import { MONETIZATION_ENABLED } from '../../src/lib/monetization';

/* ────────────────────────────────────────────────────────────────────────────
 * Deep linking — URL params are respected
 * ──────────────────────────────────────────────────────────────────────────── */

/** Wait for a flashcard game to finish loading (its loading label goes). */
async function waitForGameLoaded(page: Page, loadingLabel: string): Promise<void> {
  await expect(page.getByText(loadingLabel).first()).toBeHidden({ timeout: 60_000 });
}

test.describe('Deep Linking — practice mode params', () => {
  test('speed mode param opens a practice session', async ({ authenticatedPage: page }) => {
    await page.goto('/practice/ch01-05?mode=speed', { waitUntil: 'domcontentloaded' });

    // The intro either asks "Could you solve these right now?" or shows "Start".
    const inSession = page.getByRole('button', { name: 'Back to practice' });
    const introButton = page
      .getByRole('button', { name: /Maybe/ })
      .or(page.getByRole('button', { name: 'Start', exact: true }));
    await expect(async () => {
      if (!(await inSession.isVisible())) {
        await introButton.first().click({ timeout: 3_000 }).catch(() => { /* the intro has gone */ });
      }
      await expect(inSession).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 60_000 });

    await expect(page.getByText(/^Question \d+ of \d+$/).first()).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/mode=speed/);
  });

  test('flashcard session with deck+mode params opens Quiz Blitz', async ({ authenticatedPage: page }) => {
    await page.goto('/flashcards/session?deck=quick&mode=quiz', { waitUntil: 'domcontentloaded' });
    await waitForGameLoaded(page, 'Getting your quiz ready');

    // Playing (a question with its difficulty) or, for an empty deck, the blitz's end screen
    await expect(
      page.getByRole('img', { name: /^Difficulty \d of 3$/ })
        .or(page.getByText(/^(Quiz master!|Great blitz!|Good try!)$/))
        .first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Close' }).first()).toBeVisible();
  });

  test('flashcard warmup mode opens the warm-up', async ({ authenticatedPage: page }) => {
    await page.goto('/flashcards/session?deck=warmup&mode=warmup', { waitUntil: 'domcontentloaded' });
    await waitForGameLoaded(page, 'Preparing warm-up');

    // The first part is "Calm Your Mind" (an empty deck sends the child back to the hub)
    await expect(async () => {
      const onHub = /\/flashcards$/.test(new URL(page.url()).pathname);
      const calm = await page.getByRole('heading', { name: 'Calm Your Mind' }).first().isVisible();
      expect(onHub || calm).toBe(true);
    }).toPass({ timeout: 20_000 });
  });

  test('flashcard speed mode opens the Speed Round', async ({ authenticatedPage: page }) => {
    await page.goto('/flashcards/session?deck=quick&mode=speed', { waitUntil: 'domcontentloaded' });
    await waitForGameLoaded(page, 'Getting your speed round ready');

    // The countdown, the round itself, or (empty deck) its end screen
    await expect(
      page.getByText(/^([123]|Go!)$/)
        .or(page.getByRole('heading', { name: 'Speed Round' }))
        .or(page.getByText(/^(Lightning fast!|Speed demon!|Quick thinker!|Good effort!)$/))
        .first(),
    ).toBeVisible({ timeout: 20_000 });
  });

  test('flashcard match mode opens Tap Match', async ({ authenticatedPage: page }) => {
    await page.goto('/flashcards/session?deck=quick&mode=match', { waitUntil: 'domcontentloaded' });
    await waitForGameLoaded(page, 'Getting your match game ready');

    await expect(
      page.getByRole('heading', { name: 'Tap Match' })
        .or(page.getByText(/^(Perfect memory!|Great matching!|Keep practising!)$/))
        .first(),
    ).toBeVisible({ timeout: 20_000 });
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * localStorage persistence
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('localStorage Persistence', () => {
  test('student ID persists across page navigations', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const id1 = await page.evaluate(() => localStorage.getItem('mathspark_student_id'));

    await page.goto('/practice', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const id2 = await page.evaluate(() => localStorage.getItem('mathspark_student_id'));

    expect(id1).toBeTruthy();
    expect(id2).toBe(id1);
    // And it is the signed-in child (the server only hands a child their own record)
    const res = await page.request.get(`/api/students/${id1}`);
    expect(res.status()).toBe(200);
    expect(((await res.json()) as { id: string }).id).toBe(id1);
  });

  test('student grade persists in localStorage', async ({ authenticatedPage: page, studentProfile }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const grade = await page.evaluate(() => localStorage.getItem('mathspark_student_grade'));
    expect(grade).toBe(String(studentProfile.grade));
  });

  test('subscription tier persists in localStorage', async ({ authenticatedPage: page, studentProfile }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const tier = await page.evaluate(() => localStorage.getItem('mathspark_subscription_tier'));
    expect(tier).toBe(String(studentProfile.tier));
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Public pages accessible without auth
 * ──────────────────────────────────────────────────────────────────────────── */

publicTest.describe('Public Pages — no auth required', () => {
  const publicRoutes: { route: string; heading: RegExp }[] = [
    { route: '/', heading: /Try an IPM practice question/i },
    // /pricing exists only while monetization is on (see e2e/pricing)
    ...(MONETIZATION_ENABLED ? [{ route: '/pricing', heading: /IPM prep for a fraction of coaching costs/i }] : []),
    { route: '/start', heading: /I'm Sparky/ },
    { route: '/student/login', heading: /^Student sign in$/ },
    { route: '/auth/login', heading: /^Parent sign in$/ },
    { route: '/auth/register', heading: /^Create your account$/ },
  ];

  for (const { route, heading } of publicRoutes) {
    publicTest(`${route} loads without auth`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });

      await publicExpect(page.getByRole('heading', { name: heading }).first()).toBeVisible({ timeout: 20_000 });
      publicExpect(new URL(page.url()).pathname).toBe(route);
    });
  }
});

/* ────────────────────────────────────────────────────────────────────────────
 * Auth-protected pages redirect when unauthenticated
 * ──────────────────────────────────────────────────────────────────────────── */

publicTest.describe('Auth Protection — redirects', () => {
  const protectedRoutes = [
    '/home',
    '/chapters',
    '/practice',
    '/progress',
    '/flashcards',
    '/profile',
    '/leaderboard',
    '/chat',
    '/test',
  ];

  for (const route of protectedRoutes) {
    publicTest(`${route} redirects or blocks without auth`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });

      // A new visitor is sent to onboarding (or, on a device that has signed in
      // before, to student sign in). The signed-in screen never shows.
      // The redirect runs in the page's effect, so it waits for the page to hydrate
      await page.waitForURL(/\/start$|\/student\/login|\/auth\/login/, { timeout: 60_000 });
      await publicExpect(page.getByText(/good (morning|afternoon|evening)/i)).toHaveCount(0);
      await publicExpect(page.locator('nav[aria-label="Main"]')).toBeHidden();
    });
  }
});

/* ────────────────────────────────────────────────────────────────────────────
 * Responsive — mobile viewport checks
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Responsive — touch targets', () => {
  test('bottom nav touch targets are at least 44px', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const navLinks = page.getByRole('navigation', { name: 'Main' }).getByRole('link');
    await expect(navLinks).toHaveCount(4, { timeout: 15_000 });

    for (let i = 0; i < 4; i++) {
      await expect(navLinks.nth(i)).toBeVisible();
      const box = await navLinks.nth(i).boundingBox();
      expect(box, `nav link ${i} has no box`).not.toBeNull();
      // WCAG target size; the app's own rule is 48px
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
    }
  });
});
