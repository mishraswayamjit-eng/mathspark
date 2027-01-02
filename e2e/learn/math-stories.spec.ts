import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';

// /learn/stories: the stories for the child's grade (data/math-stories.json),
// a "Kind of story" chip row (All + only the categories that have a story for
// this grade), and cards that open (aria-expanded) to the story and its maths
// connection. "Sparky's challenge" is hidden until the stories carry checked answers
// (owner decision, 1 Jan 2027; src/lib/storyChallenge.ts): no story has one yet.
// The default test child is in Grade 4, which has stories in several categories.

async function openStories(page: Page): Promise<void> {
  await page.goto('/learn/stories', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: 'Maths stories' })).toBeVisible({ timeout: 30_000 });
  await waitForDataLoad(page);
  await expect(storyCards(page).first()).toBeVisible({ timeout: 30_000 });
}

/** The header button of each story card (the button that opens it, straight inside the card's <li>). */
function storyCards(page: Page) {
  return page.locator('li > button[aria-expanded]');
}

function filters(page: Page) {
  return page.getByRole('group', { name: 'Kind of story' });
}

test.describe('Math Stories — page load', () => {
  test('shows heading and story count', async ({ authenticatedPage: page }) => {
    await openStories(page);
    const count = await storyCards(page).count();
    expect(count).toBeGreaterThan(0);
    // The subtitle counts the stories on screen
    await expect(page.getByText(`${count} stories`, { exact: false }).first()).toBeVisible();
  });

  test('shows category filter chips', async ({ authenticatedPage: page }) => {
    await openStories(page);
    const all = filters(page).getByRole('button', { name: 'All', exact: true });
    await expect(all).toBeVisible();
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    // At least one category chip beside "All"
    expect(await filters(page).getByRole('button').count()).toBeGreaterThan(1);
  });

  test('story cards show the fun rating', async ({ authenticatedPage: page }) => {
    await openStories(page);
    // The stars are drawn; the rating is an image with a label
    await expect(page.getByRole('img', { name: /^Fun: [1-5] out of 5$/ }).first()).toBeVisible();
  });
});

test.describe('Math Stories — card interaction', () => {
  test('clicking a story card opens the story and its maths connection', async ({ authenticatedPage: page }) => {
    await openStories(page);
    const card = storyCards(page).first();
    await expect(card).toHaveAttribute('aria-expanded', 'false');
    await card.click();
    await expect(card).toHaveAttribute('aria-expanded', 'true');

    await expect(page.getByText('Maths connection', { exact: true })).toBeVisible();

    // Tapping again closes it
    await card.click();
    await expect(card).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByText('Maths connection', { exact: true })).toHaveCount(0);
  });

  test("no Sparky's challenge is shown while the stories have no answers", async ({ authenticatedPage: page }) => {
    await openStories(page);
    await storyCards(page).first().click();
    await expect(page.getByText('Maths connection', { exact: true })).toBeVisible();
    await expect(page.getByText("Sparky's challenge", { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /think about it|check my answer/i })).toHaveCount(0);
  });

  test('category filter narrows the stories to that kind', async ({ authenticatedPage: page }) => {
    await openStories(page);
    const total = await storyCards(page).count();

    // The first category chip after "All"
    const chip = filters(page).getByRole('button').nth(1);
    const label = ((await chip.textContent()) ?? '').trim();
    expect(label.length).toBeGreaterThan(0);
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');

    // Every card left is that kind (its chip is in the card header), and there are no more than before
    const shown = storyCards(page);
    await expect(shown.first()).toBeVisible();
    const n = await shown.count();
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(total);
    for (let i = 0; i < n; i++) {
      await expect(shown.nth(i)).toContainText(label);
    }

    // "All" brings every story back
    await filters(page).getByRole('button', { name: 'All', exact: true }).click();
    await expect(storyCards(page)).toHaveCount(total);
  });
});
