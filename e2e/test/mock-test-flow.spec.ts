import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad, carryOnIfOpen } from '../helpers/wait';
import { freshOpenQuickTestId } from '../helpers/api';

// Starting a test is limited to 5 per child per 10 minutes, and the API hands
// back the open test instead of starting another. So the tests below share one
// open quick test with time left (the one already open, or a new one started
// through the API), and leave it open.
let openTestId: string | null = null;

async function openSharedTest(page: Page): Promise<void> {
  if (!openTestId) openTestId = await freshOpenQuickTestId(page);
  await page.goto(`/test/${openTestId}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'Exit test' })).toBeVisible({ timeout: 60_000 });
  await waitForDataLoad(page);
}

/** The answer buttons (A to D) of the question on screen. */
function answerButton(page: Page, key: 'A' | 'B' | 'C' | 'D') {
  return page.locator('button[aria-pressed]').filter({ has: page.getByText(key, { exact: true }) }).first();
}

/** The counter button in the action bar ("Q3/15 · 2 answered") that opens the navigator. */
function counterButton(page: Page) {
  return page.getByRole('button', { name: /^Q\d+\/\d+/ });
}

test.describe('Test Hub', () => {
  test('test hub shows the heading and the quick test', async ({ authenticatedPage: page }) => {
    await page.goto('/test', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { name: 'Tests', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Quick test', exact: true })).toBeVisible();
  });

  test('test hub shows all test types', async ({ authenticatedPage: page }) => {
    await page.goto('/test', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    for (const type of ['Quick test', 'Full mock', 'Past papers']) {
      await expect(page.getByRole('heading', { name: type, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('button', { name: /start quick test/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /start full mock/i })).toBeVisible();
  });

  test('test history page loads', async ({ authenticatedPage: page }) => {
    await page.goto('/test/history', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);
    await expect(page.getByRole('heading', { name: 'Test history' })).toBeVisible();
  });
});

test.describe('Test Creation & UI', () => {
  test('"Start quick test" opens a test', async ({ authenticatedPage: page }) => {
    await page.goto('/test', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const startButton = page.getByRole('button', { name: /start quick test/i });
    await expect(startButton).toBeVisible({ timeout: 10_000 });
    await startButton.click();
    await carryOnIfOpen(page);

    await page.waitForURL(/\/test\/[^/]+$/, { timeout: 90_000 });
    await expect(page.getByRole('button', { name: 'Exit test' })).toBeVisible({ timeout: 60_000 });
    await expect(answerButton(page, 'A')).toBeVisible();
  });

  test('timer visible on test page', async ({ authenticatedPage: page }) => {
    await openSharedTest(page);
    await expect(page.getByRole('timer')).toHaveText(/\d+:\d{2}/);
  });

  test('question counter visible', async ({ authenticatedPage: page }) => {
    await openSharedTest(page);
    // "✎ 0/15" in the header: the pencil is decorative, "Answered" is for screen readers
    await expect(page.getByText(/Answered\s*\d+\/\d+/).first()).toBeVisible();
    await expect(counterButton(page)).toBeVisible();
  });
});

test.describe('Test — answer selection', () => {
  test('click option A selects it', async ({ authenticatedPage: page }) => {
    await openSharedTest(page);
    const optionA = answerButton(page, 'A');
    if ((await optionA.getAttribute('aria-pressed')) === 'true') await optionA.click();
    await expect(optionA).toHaveAttribute('aria-pressed', 'false');

    await optionA.click();
    await expect(optionA).toHaveAttribute('aria-pressed', 'true');
  });

  test('clicking same option deselects it', async ({ authenticatedPage: page }) => {
    await openSharedTest(page);
    const optionB = answerButton(page, 'B');
    if ((await optionB.getAttribute('aria-pressed')) !== 'true') await optionB.click();
    await expect(optionB).toHaveAttribute('aria-pressed', 'true');

    await optionB.click();
    await expect(optionB).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('Test — flag & navigator', () => {
  test('flag button toggles between Flag and Flagged', async ({ authenticatedPage: page }) => {
    await openSharedTest(page);
    const flagBtn = page.getByRole('button', { name: /^(Flag|Flagged)$/ });
    if ((await flagBtn.getAttribute('aria-pressed')) === 'true') await flagBtn.click();
    await expect(flagBtn).toHaveText('Flag');

    await flagBtn.click();
    await expect(flagBtn).toHaveText('Flagged');
    await expect(flagBtn).toHaveAttribute('aria-pressed', 'true');

    await flagBtn.click();
    await expect(flagBtn).toHaveText('Flag');
    await expect(flagBtn).toHaveAttribute('aria-pressed', 'false');
  });

  test('the counter button opens the question navigator', async ({ authenticatedPage: page }) => {
    await openSharedTest(page);
    await counterButton(page).click();
    const dialog = page.getByRole('dialog', { name: 'Question navigator' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await dialog.getByRole('button', { name: 'Close the question navigator' }).click();
    await expect(dialog).toBeHidden();
  });

  test('navigator shows answered and flagged counts and the colour key', async ({ authenticatedPage: page }) => {
    await openSharedTest(page);
    await counterButton(page).click();
    const dialog = page.getByRole('dialog', { name: 'Question navigator' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await expect(dialog.getByText(/^Answered: \d+\/\d+$/)).toBeVisible();
    await expect(dialog.getByText(/^Flagged: \d+$/)).toBeVisible();
    await expect(dialog.getByRole('list', { name: 'What the colours mean' })).toBeVisible();
  });

  test('tapping a question number in the navigator jumps to it', async ({ authenticatedPage: page }) => {
    await openSharedTest(page);
    await counterButton(page).click();
    const dialog = page.getByRole('dialog', { name: 'Question navigator' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });

    await dialog.getByRole('button', { name: /^Question 2,/ }).click();
    await expect(dialog).toBeHidden();
    await expect(counterButton(page)).toHaveText(/^Q2\//);
  });
});

test.describe('Test — submit & quit', () => {
  test('Next reaches the last question, where Submit opens the confirmation with counts', async ({ authenticatedPage: page }) => {
    await openSharedTest(page);

    const counterText = (await counterButton(page).textContent()) ?? '';
    const total = Number(/^Q\d+\/(\d+)/.exec(counterText)?.[1]);
    expect(total).toBeGreaterThan(1);

    const nextBtn = page.getByRole('button', { name: /^next$/i });
    const submitBtn = page.getByRole('button', { name: /^submit$/i });
    for (let i = 0; i < total && (await nextBtn.isVisible()); i++) {
      await nextBtn.click();
    }
    await expect(counterButton(page)).toHaveText(new RegExp(`^Q${total}/${total}`));
    await expect(nextBtn).toBeHidden();
    await expect(submitBtn).toBeVisible();

    await submitBtn.click();
    const dialog = page.getByRole('dialog', { name: 'Ready to submit?' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await expect(dialog.getByText('Questions attempted')).toBeVisible();
    await expect(dialog.getByText('Unanswered', { exact: true })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /submit test/i })).toBeVisible();

    // Leave the shared test open for the tests that follow
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  });

  test('"Exit test" asks before leaving', async ({ authenticatedPage: page }) => {
    await openSharedTest(page);
    await page.getByRole('button', { name: 'Exit test' }).click();

    const dialog = page.getByRole('dialog', { name: 'Leave the test?' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await expect(dialog.getByRole('button', { name: 'Keep going' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Leave for now' })).toBeVisible();
  });

  test('"Keep going" closes the leave question', async ({ authenticatedPage: page }) => {
    await openSharedTest(page);
    await page.getByRole('button', { name: 'Exit test' }).click();

    const dialog = page.getByRole('dialog', { name: 'Leave the test?' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await dialog.getByRole('button', { name: 'Keep going' }).click();
    await expect(dialog).toBeHidden({ timeout: 3_000 });
    await expect(page).toHaveURL(new RegExp(`/test/${openTestId}$`));
  });
});
