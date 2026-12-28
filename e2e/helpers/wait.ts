import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Wait for skeleton loaders / loading spinners to disappear,
 * indicating the page has finished its initial data fetch.
 */
export async function waitForDataLoad(page: Page, timeout = 15_000): Promise<void> {
  // The app uses animate-pulse skeletons and "Loading..." text
  await Promise.all([
    page
      .locator('[class*="animate-pulse"]')
      .first()
      .waitFor({ state: 'hidden', timeout })
      .catch(() => { /* no skeleton on this page */ }),
    page
      .getByText('Loading...', { exact: false })
      .first()
      .waitFor({ state: 'hidden', timeout })
      .catch(() => { /* no loading text */ }),
  ]);
}

/** Wait for Next.js client hydration. */
export async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    return document.querySelector('#__next') !== null
      || document.querySelector('[data-nextjs-scroll-focus-boundary]') !== null
      || document.readyState === 'complete';
  }, { timeout: 10_000 });
}

/**
 * After tapping a start button on /test: when a test is already open, the page
 * asks whether to carry on with it or end it. Carry on, so the caller lands in
 * a test either way. Does nothing when the dialog does not appear.
 */
export async function carryOnIfOpen(page: Page): Promise<void> {
  const carryOn = page.locator('button').filter({ hasText: /carry on with it/i }).first();
  await carryOn
    .waitFor({ state: 'visible', timeout: 3_000 })
    .then(() => carryOn.click())
    .catch(() => { /* no test was open: the new one is starting */ });
}

/**
 * Tap `target` until `result` shows. A page is on screen before React has
 * attached its handlers, so a first tap straight after page.goto() can land on
 * a button that does nothing yet. Tapping again once it is live is harmless
 * here: use this only where the tap moves to another step or page.
 */
export async function tapUntilVisible(target: Locator, result: Locator, timeout = 30_000): Promise<void> {
  await expect(async () => {
    if (!(await result.isVisible())) {
      await target.click({ timeout: 5_000 });
    }
    await expect(result).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout });
}
