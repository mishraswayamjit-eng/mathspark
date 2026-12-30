import { test, expect, publicTest, publicExpect } from '../fixtures/auth';
import { waitForDataLoad, carryOnIfOpen } from '../helpers/wait';

const NAV_ITEMS = [
  { label: 'Today', href: '/home', heading: /good (morning|afternoon|evening)/i },
  { label: 'Learn', href: '/learn', heading: /pick a topic and see how far you are/i },
  { label: 'Practise', href: '/practice', heading: /pick how you want to practise/i },
  { label: 'Progress', href: '/progress', heading: /my progress/i },
] as const;

// Routes that have no tab of their own, and the tab that lights up for them.
const TAB_FOR_ROUTE = [
  { route: '/learn/lessons', tab: '/learn' },
  { route: '/learn/stories', tab: '/learn' },
  { route: '/learn/concept-map', tab: '/learn' },
  { route: '/chapters', tab: '/practice' },
  // A topic page lights the tab the child came from (Practise unless told otherwise)
  { route: '/topic/gr5_fractions', tab: '/practice' },
  { route: '/topic/gr5_fractions?from=learn', tab: '/learn' },
  { route: '/flashcards', tab: '/practice' },
  { route: '/practice/skill-drill', tab: '/practice' },
  { route: '/practice/exam-tips', tab: '/practice' },
  { route: '/test', tab: '/practice' },
  { route: '/exam-prep/predictor', tab: '/practice' },
  // Strategy Bank and Mistake Patterns are Learn pages, unless the link that
  // opened them says they came from Practise
  { route: '/learn/strategies', tab: '/learn' },
  { route: '/learn/mistakes', tab: '/learn' },
  { route: '/learn/strategies?from=practice', tab: '/practice' },
  { route: '/learn/living', tab: '/learn' },
  { route: '/leaderboard', tab: '/progress' },
  { route: '/profile', tab: '/progress' },
] as const;

/**
 * The main navigation landmark. This file runs in the phone project (430 wide),
 * where it is the bottom tab bar; at tablet and laptop widths the same landmark
 * is the rail or sidebar (see e2e/navigation/shell-layouts.spec.ts).
 */
function bottomNav(page: import('@playwright/test').Page) {
  return page.getByRole('navigation', { name: 'Main' });
}

test.describe('BottomNav — visibility', () => {
  test('shows 4 navigation tabs on /home', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const nav = bottomNav(page);
    for (const item of NAV_ITEMS) {
      await expect(
        nav.getByText(item.label, { exact: true }).first(),
      ).toBeVisible({ timeout: 10_000 });
    }

    // Exactly four tabs, and none of the retired ones
    const tabs = page.locator('nav[aria-label="Main"] a[href]');
    await expect(tabs).toHaveCount(NAV_ITEMS.length);
    for (const retired of ['/chat', '/flashcards', '/profile']) {
      await expect(page.locator(`nav[aria-label="Main"] a[href="${retired}"]`)).toHaveCount(0);
    }
  });

  test('BottomNav is hidden on landing page', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const nav = bottomNav(page);
    const homeLink = nav.getByText('Today', { exact: true });
    await expect(homeLink).toBeHidden({ timeout: 5_000 });
  });

  test('BottomNav is hidden on auth pages', async ({ page }) => {
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });

    const nav = bottomNav(page);
    const homeLink = nav.getByText('Today', { exact: true });
    await expect(homeLink).toBeHidden({ timeout: 5_000 });
  });

  test('BottomNav is hidden on /start onboarding', async ({ page }) => {
    await page.goto('/start', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1_000);

    const nav = bottomNav(page);
    const homeLink = nav.getByText('Today', { exact: true });
    await expect(homeLink).toBeHidden({ timeout: 5_000 });
  });

  test('BottomNav is shown on the new index pages', async ({ authenticatedPage: page }) => {
    for (const route of ['/learn', '/test', '/practice/exam-tips']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await waitForDataLoad(page);

      await expect(
        page.locator('nav[aria-label="Main"]').getByText('Today', { exact: true }),
      ).toBeVisible({ timeout: 10_000 });
    }
  });
});

test.describe('BottomNav — tab navigation', () => {
  for (const item of NAV_ITEMS) {
    test(`clicking "${item.label}" tab navigates to ${item.href}`, async ({
      authenticatedPage: page,
    }) => {
      // Start from /home
      await page.goto('/home', { waitUntil: 'domcontentloaded' });
      await waitForDataLoad(page);

      if (item.href === '/home') {
        // Already on /home — just verify heading
        await expect(
          page.getByText(item.heading).first(),
        ).toBeVisible({ timeout: 15_000 });
        return;
      }

      const nav = bottomNav(page);
      await nav.locator(`a[href="${item.href}"]`).first().click();
      // Generous: under the dev server a screen opened for the first time is compiled on the spot
      await page.waitForURL(item.href, { timeout: 45_000 });
      await waitForDataLoad(page);

      await expect(
        page.getByText(item.heading).first(),
      ).toBeVisible({ timeout: 15_000 });
    });
  }
});

test.describe('BottomNav — active state', () => {
  for (const item of NAV_ITEMS) {
    test(`active state is correct on ${item.href}`, async ({ authenticatedPage: page }) => {
      await page.goto(item.href, { waitUntil: 'domcontentloaded' });
      await waitForDataLoad(page);

      const nav = bottomNav(page);
      const tab = nav.locator(`a[href="${item.href}"]`).first();
      await expect(tab).toBeVisible({ timeout: 10_000 });

      // The active tab is marked as the current page
      await expect(tab).toHaveAttribute('aria-current', 'page');
    });
  }

  for (const { route, tab: tabHref } of TAB_FOR_ROUTE) {
    test(`${route} lights up the ${tabHref} tab`, async ({ authenticatedPage: page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await waitForDataLoad(page);

      const tabs = page.locator('nav[aria-label="Main"] a[href]');
      await expect(tabs.first()).toBeVisible({ timeout: 10_000 });

      // Exactly one tab is current, and it is the expected one
      await expect(page.locator('nav[aria-label="Main"] a[aria-current="page"]')).toHaveCount(1);
      await expect(
        page.locator(`nav[aria-label="Main"] a[href="${tabHref}"]`),
      ).toHaveAttribute('aria-current', 'page');
    });
  }
});

test.describe('BottomNav — hidden during immersive flows', () => {
  test('hidden during active test', async ({ authenticatedPage: page }) => {
    await page.goto('/test', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const startButton = page.getByRole('button', { name: /start quick test/i });
    await expect(startButton).toBeVisible({ timeout: 10_000 });

    await startButton.click();
    await carryOnIfOpen(page);
    await page.waitForURL(/\/test\/[^/]+$/, { timeout: 90_000 });
    // The test is on screen (its own exit button), and there is no navigation at all
    await expect(page.getByRole('button', { name: 'Exit test' })).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('nav[aria-label="Main"]')).toHaveCount(0);
  });

  test('hidden during a practice session, along with the floating Sparky button', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/practice/ch01-05', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    // A practice session (/practice/<topicId>) has its own back arrow and, on a
    // phone, no tab bar. (From 700 wide the rail stays: see shell-layouts.spec.ts.)
    expect(page.viewportSize()!.width).toBeLessThan(700);
    await expect(
      page.getByRole('button', { name: 'Back to practice' })
        .or(page.getByRole('button', { name: /Maybe/ }))
        .or(page.getByRole('button', { name: 'Start', exact: true }))
        .first(),
    ).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('nav[aria-label="Main"]')).toBeHidden({ timeout: 5_000 });
    // The floating chat button is put away too (the session has its own "Ask Sparky" buttons).
    await expect(page.locator('button[aria-label="Ask Sparky"][class*="fixed"]')).toHaveCount(0);
  });

  test('still shown on the practice hub and the other screens under /practice', async ({
    authenticatedPage: page,
  }) => {
    for (const route of ['/practice', '/practice/daily', '/practice/skill-drill', '/practice/exam-tips']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await waitForDataLoad(page);

      await expect(
        page.locator('nav[aria-label="Main"]').getByText('Today', { exact: true }),
      ).toBeVisible({ timeout: 10_000 });
    }
  });

  test('hidden during flashcard session', async ({ authenticatedPage: page }) => {
    await page.goto('/flashcards/session?deck=quick&mode=classic', {
      waitUntil: 'domcontentloaded',
    });
    await waitForDataLoad(page);

    // The session is on screen (a card, or the kind empty state), and no navigation shows
    await expect(
      page.locator('[aria-roledescription="flashcard"]').or(page.getByText(/no cards available/i)).first(),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('nav[aria-label="Main"]')).toHaveCount(0);
  });
});
