import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';

// /learn/strategies: the exam strategies for the child's grade
// (data/strategy-bank.json), grouped under a heading per category, a "Kind of
// strategy" chip row, and cards that open (aria-expanded) to "When to use",
// "How it works", an example, "Sparky says" and the time-saved and level chips.
// The default test child is in Grade 4: it has strategies in most categories
// but none for "Negative marking".

async function openStrategies(page: Page): Promise<void> {
  await page.goto('/learn/strategies', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: 'Strategy bank' })).toBeVisible({ timeout: 30_000 });
  await waitForDataLoad(page);
  await expect(strategyCards(page).first()).toBeVisible({ timeout: 30_000 });
}

/** The header button of each strategy card (straight inside the card's <li>). */
function strategyCards(page: Page) {
  return page.locator('li > button[aria-expanded]');
}

function filters(page: Page) {
  return page.getByRole('group', { name: 'Kind of strategy' });
}

test.describe('Strategy Bank — page load', () => {
  test('shows heading and strategy count', async ({ authenticatedPage: page }) => {
    await openStrategies(page);
    const count = await strategyCards(page).count();
    expect(count).toBeGreaterThan(0);
    await expect(page.getByText(`${count} exam strategies`, { exact: false })).toBeVisible();
  });

  test('shows category filter buttons', async ({ authenticatedPage: page }) => {
    await openStrategies(page);
    const count = await strategyCards(page).count();
    const all = filters(page).getByRole('button', { name: `All (${count})` });
    await expect(all).toBeVisible();
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    for (const name of ['Time management', 'Elimination', 'Estimation', 'Speed tricks']) {
      await expect(filters(page).getByRole('button', { name, exact: true })).toBeVisible();
    }
  });

  test('strategy cards are grouped under category headings', async ({ authenticatedPage: page }) => {
    await openStrategies(page);
    await expect(page.getByRole('heading', { level: 2, name: 'Time management' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Speed tricks' })).toBeVisible();
    // Each card has a name
    await expect(strategyCards(page).first()).toHaveText(/\w{3,}/);
  });
});

test.describe('Strategy Bank — category filtering', () => {
  test('choosing a category shows only that kind', async ({ authenticatedPage: page }) => {
    await openStrategies(page);
    const total = await strategyCards(page).count();

    const chip = filters(page).getByRole('button', { name: 'Elimination', exact: true });
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await waitForDataLoad(page);

    // The group headings go when one kind is chosen, and fewer cards show
    await expect(page.getByRole('heading', { level: 2, name: 'Time management' })).toHaveCount(0);
    await expect(strategyCards(page).first()).toBeVisible({ timeout: 30_000 });
    const n = await strategyCards(page).count();
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(total);
  });

  test('a category with nothing for this grade says so, and "Show all" goes back', async ({ authenticatedPage: page }) => {
    await openStrategies(page);
    await filters(page).getByRole('button', { name: 'Negative marking', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'No strategies found.' })).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Show all' }).click();
    await expect(strategyCards(page).first()).toBeVisible({ timeout: 30_000 });
    await expect(filters(page).getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('Strategy Bank — card expand/collapse', () => {
  test('clicking a strategy card opens its details', async ({ authenticatedPage: page }) => {
    await openStrategies(page);
    const card = strategyCards(page).first();
    await expect(card).toHaveAttribute('aria-expanded', 'false');
    await card.click();
    await expect(card).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('When to use', { exact: true })).toBeVisible();
    await expect(page.getByText('How it works', { exact: true })).toBeVisible();

    await card.click();
    await expect(card).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByText('When to use', { exact: true })).toHaveCount(0);
  });

  test('an open card shows the example and Sparky\'s tip', async ({ authenticatedPage: page }) => {
    await openStrategies(page);
    await strategyCards(page).first().click();
    await expect(page.getByText('Example', { exact: true })).toBeVisible();
    for (const term of ['Scenario:', 'Action:', 'Result:']) {
      await expect(page.getByRole('term').filter({ hasText: term })).toBeVisible();
    }
    await expect(page.getByText('Sparky says', { exact: true })).toBeVisible();
  });

  test('an open card shows the time saved, the level and the grades', async ({ authenticatedPage: page }) => {
    await openStrategies(page);
    await strategyCards(page).first().click();
    await expect(page.getByText(/^Saves .+/)).toBeVisible();
    await expect(page.getByText(/^(Beginner|Advanced)$/)).toBeVisible();
    await expect(page.getByText(/^Grades \d+–\d+$/)).toBeVisible();
  });
});
