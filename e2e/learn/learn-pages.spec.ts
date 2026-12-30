import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';

// The Learn reading pages share one pattern (src/components/lesson/learnParts.tsx):
// a page heading (h1), chip rows that are labelled groups of toggle buttons
// (aria-pressed), and cards whose header is a button that opens them
// (aria-expanded), straight inside the card's <li>.

/** The header buttons of the opening cards on a Learn reading page. */
function expandCards(page: Page) {
  return page.locator('li > button[aria-expanded]');
}

async function openPage(page: Page, path: string, heading: string): Promise<void> {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible({ timeout: 30_000 });
  await waitForDataLoad(page);
}

/* ────────────────────────────────────────────────────────────────────────────
 * Sparky explains
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Sparky explains — /learn/examples', () => {
  /** The example rows: links to /learn/examples/<id>. */
  const exampleRows = (page: Page) => page.locator('a[href^="/learn/examples/"]');

  test('page shows heading and example count', async ({ authenticatedPage: page }) => {
    await openPage(page, '/learn/examples', 'Sparky explains');
    // A grade with no examples of its own (Grade 4) opens on every grade, so there is always a list
    await expect(exampleRows(page).first()).toBeVisible({ timeout: 30_000 });
    const n = await exampleRows(page).count();
    await expect(page.getByText(`${n} worked examples`, { exact: false })).toBeVisible();
  });

  test('grade filter chips visible', async ({ authenticatedPage: page }) => {
    await openPage(page, '/learn/examples', 'Sparky explains');
    const grades = page.getByRole('group', { name: 'Grade' });
    await expect(grades.getByRole('button', { name: 'All grades' })).toBeVisible();
    for (const g of [2, 4, 5, 9]) {
      await expect(grades.getByRole('button', { name: `G${g}`, exact: true })).toBeVisible();
    }
    // Exactly one grade choice is on
    await expect(grades.locator('button[aria-pressed="true"]')).toHaveCount(1);
  });

  test('topic filter chips visible', async ({ authenticatedPage: page }) => {
    await openPage(page, '/learn/examples', 'Sparky explains');
    const topics = page.getByRole('group', { name: 'Topic' });
    await expect(topics.getByRole('button', { name: 'All topics' })).toBeVisible();
    await expect(exampleRows(page).first()).toBeVisible({ timeout: 30_000 });
    // Topic chips carry their example count, e.g. "Fractions (12)"
    await expect(topics.getByRole('button', { name: /\(\d+\)$/ }).first()).toBeVisible();
  });

  test('example rows show the grade and difficulty', async ({ authenticatedPage: page }) => {
    await openPage(page, '/learn/examples', 'Sparky explains');
    await expect(exampleRows(page).first()).toBeVisible({ timeout: 30_000 });
    await expect(exampleRows(page).first()).toContainText(/Grade \d · (Easy|Medium|Hard)/);
  });

  test('choosing a grade shows only that grade', async ({ authenticatedPage: page }) => {
    await openPage(page, '/learn/examples', 'Sparky explains');
    const grades = page.getByRole('group', { name: 'Grade' });
    const g5 = grades.getByRole('button', { name: 'G5', exact: true });
    await g5.click();
    await expect(g5).toHaveAttribute('aria-pressed', 'true');
    await waitForDataLoad(page);

    const rows = exampleRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 30_000 });
    const n = await rows.count();
    for (let i = 0; i < Math.min(n, 10); i++) {
      await expect(rows.nth(i)).toContainText('Grade 5');
    }
    await expect(page.getByText(`${n} worked examples`, { exact: false })).toBeVisible();
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Concept map
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Concept map — /learn/concept-map', () => {
  test('page shows heading with concept, domain and connection counts', async ({ authenticatedPage: page }) => {
    await openPage(page, '/learn/concept-map', 'Concept map');
    await expect(page.getByText(/\d+ concepts · \d+ domains · \d+ connections/)).toBeVisible({ timeout: 30_000 });
  });

  test('domain islands are listed and open to their concepts', async ({ authenticatedPage: page }) => {
    await openPage(page, '/learn/concept-map', 'Concept map');
    const islands = expandCards(page);
    await expect(islands.first()).toBeVisible({ timeout: 30_000 });
    await expect(islands.first()).toContainText(/Show \d+ concepts/);
    await expect(islands.first()).toContainText(/\d+ links/);

    const island = islands.first();
    const shown = Number(/Show (\d+) concepts/.exec((await island.textContent()) ?? '')?.[1]);
    await island.click();
    await expect(island).toHaveAttribute('aria-expanded', 'true');
    await expect(island).toContainText('Hide concepts');
    // One stop per concept on the island's route
    const card = island.locator('xpath=..'); // the island's own <li>
    await expect(card.locator('ol > li')).toHaveCount(shown);
  });

  test('tapping a concept opens its details', async ({ authenticatedPage: page }) => {
    await openPage(page, '/learn/concept-map', 'Concept map');
    const island = expandCards(page).first();
    await expect(island).toBeVisible({ timeout: 30_000 });
    await island.click();
    const card = island.locator('xpath=..'); // the island's own <li>
    await card.locator('ol > li').first().getByRole('button').click();
    await expect(page.getByRole('dialog', { name: 'Concept details' })).toBeVisible({ timeout: 30_000 });
  });

  test('grade filters visible', async ({ authenticatedPage: page }) => {
    await openPage(page, '/learn/concept-map', 'Concept map');
    const grades = page.getByRole('group', { name: 'Grade' });
    await expect(grades.getByRole('button', { name: 'All grades' })).toBeVisible();
    await expect(grades.getByRole('button', { name: 'Grade 4', exact: true })).toBeVisible();
    await expect(grades.getByRole('button', { name: 'Grade 5', exact: true })).toBeVisible();
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Mistake patterns
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Mistake patterns — /learn/mistakes', () => {
  async function openMistakes(page: Page): Promise<void> {
    await openPage(page, '/learn/mistakes', 'Mistake patterns');
    await expect(expandCards(page).first()).toBeVisible({ timeout: 30_000 });
  }

  test('page shows heading and pattern count', async ({ authenticatedPage: page }) => {
    await openMistakes(page);
    const n = await expandCards(page).count();
    await expect(page.getByText(`${n} traps`, { exact: false })).toBeVisible();
  });

  test('category filter buttons visible', async ({ authenticatedPage: page }) => {
    await openMistakes(page);
    const n = await expandCards(page).count();
    const kinds = page.getByRole('group', { name: 'Kind of mistake' });
    const all = kinds.getByRole('button', { name: `All (${n})` });
    await expect(all).toBeVisible();
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    expect(await kinds.getByRole('button').count()).toBeGreaterThan(1);
  });

  test('pattern cards show how often the mistake happens', async ({ authenticatedPage: page }) => {
    await openMistakes(page);
    await expect(expandCards(page).first().getByText(/^(Very High|High|Medium|Low)$/)).toBeVisible();
  });

  test('clicking a pattern card opens its details', async ({ authenticatedPage: page }) => {
    await openMistakes(page);
    const card = expandCards(page).first();
    await expect(card).toHaveAttribute('aria-expanded', 'false');
    await card.click();
    await expect(card).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('Why this happens', { exact: true })).toBeVisible();
    await expect(page.getByText('How to fix it', { exact: true })).toBeVisible();
  });

  test('choosing a kind of mistake shows only that kind', async ({ authenticatedPage: page }) => {
    await openMistakes(page);
    const total = await expandCards(page).count();
    const kinds = page.getByRole('group', { name: 'Kind of mistake' });
    const chip = kinds.getByRole('button').nth(1);
    const label = ((await chip.textContent()) ?? '').trim();
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');

    const shown = expandCards(page);
    await expect(shown.first()).toBeVisible();
    const n = await shown.count();
    expect(n).toBeLessThanOrEqual(total);
    for (let i = 0; i < n; i++) {
      await expect(shown.nth(i)).toContainText(label);
    }
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Strategy bank & Maths stories (fuller coverage in strategy-bank.spec.ts and
 * math-stories.spec.ts)
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Strategy bank — /learn/strategies', () => {
  test('page loads with heading and strategies', async ({ authenticatedPage: page }) => {
    await openPage(page, '/learn/strategies', 'Strategy bank');
    await expect(page.getByText(/\d+ exam strategies/)).toBeVisible();
    await expect(expandCards(page).first()).toBeVisible({ timeout: 30_000 });
  });
});

test.describe('Maths stories — /learn/stories', () => {
  test('page loads with heading and stories', async ({ authenticatedPage: page }) => {
    await openPage(page, '/learn/stories', 'Maths stories');
    await expect(page.getByText(/\d+ stories/).first()).toBeVisible();
    await expect(expandCards(page).first()).toBeVisible({ timeout: 30_000 });
  });
});
