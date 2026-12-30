import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad, tapUntilVisible } from '../helpers/wait';

// The app shell in its three layouts (src/components/BottomNav.tsx), chosen by
// CSS breakpoints: under 700 wide the bottom tabs; 700 to 1359 the rail (96px,
// glyph over a short label); from 1360 the sidebar (232px, labels beside the
// glyphs). <nav aria-label="Main"> holds only the four destinations in every
// layout; "Ask Sparky" is the floating button on a phone and a button in the
// rail and sidebar.

const PHONE = { width: 390, height: 844 };
const TABLET = { width: 820, height: 1180 };
const LAPTOP = { width: 1440, height: 900 };

const LABELS = ['Today', 'Learn', 'Practise', 'Progress'] as const;

function mainNav(page: Page) {
  return page.getByRole('navigation', { name: 'Main' });
}

async function openHome(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto('/home', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/good (morning|afternoon|evening)/i).first()).toBeVisible({ timeout: 30_000 });
  await waitForDataLoad(page);
}

/** Open a practice session, get past its intro, and wait for its own back button. */
async function openPracticeSession(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto('/practice/ch01-05', { waitUntil: 'domcontentloaded' });
  const inSession = page.getByRole('button', { name: 'Back to practice' });
  // The intro either asks "Could you solve these right now?" or shows "Start".
  const introButton = page
    .getByRole('button', { name: /Maybe/ })
    .or(page.getByRole('button', { name: 'Start', exact: true }));
  await expect(async () => {
    if (!(await inSession.isVisible())) {
      await introButton.first().click({ timeout: 3_000 }).catch(() => { /* the intro has gone */ });
    }
    await expect(inSession).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 60_000 });
}

/** Opening "Ask Sparky" shows the chat panel. */
async function expectAskSparkyOpensChat(page: Page): Promise<void> {
  const ask = page.getByRole('button', { name: 'Ask Sparky' });
  await expect(ask).toHaveCount(1);
  await expect(ask).toBeVisible();
  // Tap again if the first tap landed before React attached the handler
  await tapUntilVisible(ask, page.getByRole('dialog', { name: 'Sparky chat' }), 60_000);
}

test.describe('Shell — phone (390 wide)', () => {
  test('bottom tabs with the four destinations, no rail', async ({ authenticatedPage: page }) => {
    await openHome(page, PHONE);
    const nav = mainNav(page);
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link')).toHaveCount(4);
    for (const label of LABELS) {
      await expect(nav.getByRole('link', { name: label })).toBeVisible();
    }

    // A bar across the bottom of the screen, not a column on the left
    const box = (await nav.boundingBox())!;
    expect(box.width).toBeGreaterThan(PHONE.width - 4);
    expect(box.y + box.height).toBeGreaterThan(PHONE.height - 4);
    expect(box.height).toBeLessThan(120);
    // The rail's profile link ("Your profile: <name> Grade n") is not shown; the
    // page header's own avatar link ("Your profile") is a different control
    await expect(page.getByRole('link', { name: /^Your profile: / })).toBeHidden();
  });

  test('"Ask Sparky" is the floating button and opens the chat', async ({ authenticatedPage: page }) => {
    await openHome(page, PHONE);
    await expectAskSparkyOpensChat(page);
  });

  test('in a practice session the tabs are hidden', async ({ authenticatedPage: page }) => {
    await openPracticeSession(page, PHONE);
    await expect(mainNav(page)).toBeHidden();
  });
});

test.describe('Shell — tablet (820 wide)', () => {
  test('the rail on the left with the four destinations', async ({ authenticatedPage: page }) => {
    await openHome(page, TABLET);
    const nav = mainNav(page);
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link')).toHaveCount(4);
    for (const label of LABELS) {
      await expect(nav.getByRole('link', { name: label })).toBeVisible();
    }

    // A narrow column at the left edge, the links stacked
    const box = (await nav.boundingBox())!;
    expect(box.x).toBeLessThan(20);
    expect(box.width).toBeLessThan(100);
    const first = (await nav.getByRole('link').nth(0).boundingBox())!;
    const second = (await nav.getByRole('link').nth(1).boundingBox())!;
    expect(second.y).toBeGreaterThan(first.y + first.height - 1);
    // The rail carries the profile link
    await expect(page.getByRole('link', { name: /^Your profile: / })).toBeVisible();
  });

  test('"Ask Sparky" is in the rail and opens the chat', async ({ authenticatedPage: page }) => {
    await openHome(page, TABLET);
    // The floating button is a phone thing; the rail's button is the only one
    await expectAskSparkyOpensChat(page);
  });

  test('in a practice session the rail stays', async ({ authenticatedPage: page }) => {
    await openPracticeSession(page, TABLET);
    const nav = mainNav(page);
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link')).toHaveCount(4);
    expect((await nav.boundingBox())!.width).toBeLessThan(100);
  });
});

test.describe('Shell — laptop (1440 wide)', () => {
  test('the sidebar with labels beside the glyphs', async ({ authenticatedPage: page }) => {
    await openHome(page, LAPTOP);
    const nav = mainNav(page);
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link')).toHaveCount(4);

    // Wider than the rail, at the left edge
    const box = (await nav.boundingBox())!;
    expect(box.x).toBeLessThan(20);
    expect(box.width).toBeGreaterThan(150);
    expect(box.width).toBeLessThan(260);

    // Each label sits beside its glyph (same row), and is visible
    for (const label of LABELS) {
      const link = nav.getByRole('link', { name: label });
      await expect(link.getByText(label, { exact: true })).toBeVisible();
      const linkBox = (await link.boundingBox())!;
      expect(linkBox.height).toBeLessThan(72);
    }
    // The child's name and grade show at the foot of the sidebar
    await expect(page.getByRole('link', { name: /^Your profile: / }).getByText(/^Grade \d$/)).toBeVisible();
  });

  test('"Ask Sparky" is in the sidebar and opens the chat', async ({ authenticatedPage: page }) => {
    await openHome(page, LAPTOP);
    await expectAskSparkyOpensChat(page);
  });

  test('in a practice session the sidebar narrows to the rail', async ({ authenticatedPage: page }) => {
    await openPracticeSession(page, LAPTOP);
    const nav = mainNav(page);
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link')).toHaveCount(4);
    expect((await nav.boundingBox())!.width).toBeLessThan(100);
  });
});

test.describe('Shell — no sideways scrolling', () => {
  const SCREENS = [
    { route: '/home', ready: /good (morning|afternoon|evening)/i },
    { route: '/learn', ready: /pick a topic and see how far you are/i },
    { route: '/practice', ready: /pick how you want to practise/i },
    { route: '/progress', ready: /my progress/i },
  ] as const;
  const WIDTHS = [320, 390, 820, 1180, 1440] as const;

  for (const { route, ready } of SCREENS) {
    test(`${route} fits at 320, 390, 820, 1180 and 1440 wide`, async ({ authenticatedPage: page }) => {
      test.setTimeout(240_000);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await expect(page.getByText(ready).first()).toBeVisible({ timeout: 30_000 });
        await waitForDataLoad(page);

        const overflow = await page.evaluate(() => {
          const el = document.scrollingElement ?? document.documentElement;
          return el.scrollWidth - el.clientWidth;
        });
        expect(overflow, `${route} scrolls sideways by ${overflow}px at ${width} wide`).toBeLessThanOrEqual(0);
      }
    });
  }
});
