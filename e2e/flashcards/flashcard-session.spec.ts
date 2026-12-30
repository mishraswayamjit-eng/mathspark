import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';

test.describe('Flashcards Hub', () => {
  test('hub shows heading and stats bar', async ({ authenticatedPage: page }) => {
    await page.goto('/flashcards', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { name: "Sparky's Cards" })).toBeVisible({ timeout: 15_000 });

    for (const label of ['Total', 'Seen', 'Mastered', 'Streak']) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible({ timeout: 10_000 });
    }
  });

  test('hub shows the Quick start decks', async ({ authenticatedPage: page }) => {
    await page.goto('/flashcards', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { name: 'Quick start', exact: true })).toBeVisible({ timeout: 15_000 });
  });

  test('hub shows game modes', async ({ authenticatedPage: page }) => {
    await page.goto('/flashcards', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { name: 'Game modes', exact: true })).toBeVisible({ timeout: 15_000 });
    // Voice Recall is not listed (not ready yet); these four are
    for (const mode of ['Quiz Blitz', 'Speed Round', 'Tap Match', 'Pre-Exam Warm-Up']) {
      await expect(page.getByText(mode, { exact: true })).toBeVisible();
    }
  });
});

/** Open the quick deck in classic mode and wait for the first card. */
async function openQuickDeck(page: Page): Promise<void> {
  await page.goto('/flashcards/session?deck=quick&mode=classic', { waitUntil: 'domcontentloaded' });
  await expect(flashcard(page)).toBeVisible({ timeout: 30_000 });
}

/** The card itself: a button with the role description "flashcard". */
function flashcard(page: Page) {
  return page.locator('[aria-roledescription="flashcard"]');
}

/** The "3/20" chip in the top bar. */
function counter(page: Page) {
  return page.getByText(/^\d+\/\d+$/).first();
}

test.describe('Flashcard Session — card interaction', () => {
  test('session shows deck name and progress counter', async ({ authenticatedPage: page }) => {
    await openQuickDeck(page);
    // The deck's name is the heading ("Sparky's Cards" under it shows from tablet width)
    await expect(page.getByRole('heading', { level: 1, name: 'Quick Review' })).toBeVisible();
    await expect(counter(page)).toHaveText(/^1\/\d+$/);
  });

  test('tapping the card flips it, and the two answers are there', async ({ authenticatedPage: page }) => {
    await openQuickDeck(page);
    const card = flashcard(page);
    await expect(card).toHaveAttribute('aria-pressed', 'false');
    await card.click();
    await expect(card).toHaveAttribute('aria-pressed', 'true');

    const answers = page.getByRole('group', { name: 'How did that card go?' });
    await expect(answers.getByRole('button', { name: 'Nailed it!' })).toBeVisible();
    await expect(answers.getByRole('button', { name: 'Still learning' })).toBeVisible();
  });

  test('clicking a confidence button advances to the next card', async ({ authenticatedPage: page }) => {
    await openQuickDeck(page);
    const before = (await counter(page).textContent()) ?? '';
    const total = Number(before.split('/')[1]);

    await flashcard(page).click();
    await page.getByRole('button', { name: 'Still learning' }).click();

    if (total > 1) {
      await expect(counter(page)).toHaveText(`2/${total}`);
    } else {
      // A one-card deck goes straight to the end of the session
      await expect(flashcard(page)).toBeHidden({ timeout: 10_000 });
    }
  });

  test('power level indicator shows box name', async ({ authenticatedPage: page }) => {
    await openQuickDeck(page);
    const boxNames = /^(New|Rookie|Rising|Strong|Expert|Master)$/;
    await expect(page.getByText(boxNames).first()).toBeVisible();
  });

  test('close button returns to flashcards hub', async ({ authenticatedPage: page }) => {
    await openQuickDeck(page);
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.waitForURL(/\/flashcards$/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: "Sparky's Cards" })).toBeVisible({ timeout: 15_000 });
  });

  test('empty deck shows no cards message', async ({ authenticatedPage: page }) => {
    await page.goto('/flashcards/session?deck=nonexistent-deck-12345&mode=classic', {
      waitUntil: 'domcontentloaded',
    });
    await waitForDataLoad(page);

    // Either the kind empty state, or the session sends the child back to the hub
    const empty = page.getByText(/no cards available/i);
    await expect(async () => {
      const onHub = /\/flashcards$/.test(new URL(page.url()).pathname);
      expect(onHub || (await empty.isVisible())).toBe(true);
    }).toPass({ timeout: 20_000 });
  });

  test('XP shows in the top bar once a card is nailed', async ({ authenticatedPage: page }) => {
    await openQuickDeck(page);
    await expect(page.getByText(/^\d+ XP$/)).toHaveCount(0);

    await flashcard(page).click();
    await page.getByRole('button', { name: 'Nailed it!' }).click();
    await expect(page.getByText(/\d+ XP/).first()).toBeVisible({ timeout: 10_000 });
  });
});
