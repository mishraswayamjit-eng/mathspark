import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';
import { gradedQuickTestId } from '../helpers/api';

// The results page is /test/<id>/results and needs a graded test. Starting a
// test is limited to 5 per child per 10 minutes, so every test in this file
// shares one graded quick test: the child's latest, or else one played through
// the API (answered the way the test page saves answers, then submitted).
let gradedTestId: string | null = null;

async function openResults(page: Page): Promise<void> {
  if (!gradedTestId) gradedTestId = await gradedQuickTestId(page);
  await page.goto(`/test/${gradedTestId}/results`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Your results' })).toBeVisible({ timeout: 60_000 });
  // The skeleton has the same heading; the graded test has arrived when the score shows
  await expect(page.getByRole('region', { name: 'Your score' })).toBeVisible({ timeout: 60_000 });
  await waitForDataLoad(page);
}

const BAND = /outstanding|excellent|good work|keep going|good effort/i;
const TABS = ['Topics', 'Difficulty', 'Time', 'All Qs', 'Study plan'] as const;

function tab(page: Page, name: (typeof TABS)[number]) {
  return page.getByRole('button', { name, exact: true });
}

test.describe('Test Results — score', () => {
  test('shows the score as score/total with the band label and accuracy', async ({ authenticatedPage: page }) => {
    await openResults(page);
    const scoreCard = page.getByRole('region', { name: 'Your score' });
    await expect(scoreCard).toBeVisible();
    await expect(scoreCard.getByText(/^\d+\/\d+$/)).toBeVisible();
    await expect(scoreCard.getByRole('heading', { level: 2, name: BAND })).toBeVisible();
    await expect(scoreCard.getByText(/\d+% accuracy/i)).toBeVisible();
  });

  test('"What went well" comes before "Next step", then the closer look', async ({ authenticatedPage: page }) => {
    await openResults(page);
    const wentWell = page.getByRole('heading', { name: 'What went well' });
    const nextStep = page.getByText('Next step', { exact: true });
    const closer = page.getByText('A closer look', { exact: true });
    await expect(wentWell).toBeVisible();
    await expect(nextStep).toBeVisible();
    await expect(closer).toBeVisible();

    // Document order: went well → next step → details
    const order = await page.evaluate(() => {
      const find = (t: string) =>
        Array.from(document.querySelectorAll('h2, h3, span')).find((el) => el.textContent?.trim() === t);
      const a = find('What went well');
      const b = find('Next step');
      const c = find('A closer look');
      if (!a || !b || !c) return null;
      const before = (x: Element, y: Element) => !!(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING);
      return before(a, b) && before(b, c);
    });
    expect(order).toBe(true);
  });
});

test.describe('Test Results — a closer look', () => {
  test('the five section tabs are there, Topics first and on', async ({ authenticatedPage: page }) => {
    await openResults(page);
    for (const name of TABS) {
      await expect(tab(page, name)).toBeVisible();
    }
    await expect(tab(page, 'Topics')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: 'How each topic went' })).toBeVisible();
    await expect(page.getByText(/^\d+%$/).first()).toBeVisible();
  });

  test('Difficulty shows the easy, medium and hard breakdown', async ({ authenticatedPage: page }) => {
    await openResults(page);
    await tab(page, 'Difficulty').click();
    await expect(tab(page, 'Difficulty')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: 'Easy, medium and hard' })).toBeVisible();
  });

  test('Time shows the time section', async ({ authenticatedPage: page }) => {
    await openResults(page);
    await tab(page, 'Time').click();
    await expect(page.getByRole('heading', { name: 'Your time' })).toBeVisible();
  });

  test('All Qs lists every question, and a question opens to show the answers', async ({ authenticatedPage: page }) => {
    await openResults(page);
    await tab(page, 'All Qs').click();
    await expect(page.getByRole('heading', { name: 'All questions' })).toBeVisible();

    const q1 = page.getByRole('button', { name: /^Q1\b/ });
    await expect(q1).toHaveAttribute('aria-expanded', 'false');
    await q1.click();
    await expect(q1).toHaveAttribute('aria-expanded', 'true');
    // The keyed answer is always marked; the child's own answer is marked too
    await expect(page.getByText(/(Your answer|Right answer)/).first()).toBeVisible();
    // The opened question has its own "Ask Sparky" (the test is marked); it opens the chat
    await page.getByRole('button', { name: 'Ask Sparky' }).first().click();
    await expect(page.getByRole('dialog', { name: 'Sparky chat' })).toBeVisible({ timeout: 15_000 });
  });

  test('Study plan shows the plan', async ({ authenticatedPage: page }) => {
    await openResults(page);
    await tab(page, 'Study plan').click();
    await expect(page.getByRole('heading', { name: 'Your study plan' })).toBeVisible();
  });
});

test.describe('Test Results — ways on', () => {
  test('"Take another test" goes to the Tests screen', async ({ authenticatedPage: page }) => {
    await openResults(page);
    const takeAnother = page.getByRole('link', { name: 'Take another test' }).first();
    await expect(takeAnother).toBeVisible();
    await takeAnother.click();
    await page.waitForURL(/\/test$/, { timeout: 15_000 });
  });

  test('"View all tests" goes to the test history', async ({ authenticatedPage: page }) => {
    await openResults(page);
    const viewAll = page.getByRole('link', { name: 'View all tests' });
    await expect(viewAll).toBeVisible();
    await viewAll.click();
    await page.waitForURL(/\/test\/history/, { timeout: 15_000 });
  });

  test('"Back to learning" links to the chapters', async ({ authenticatedPage: page }) => {
    await openResults(page);
    await expect(page.getByRole('link', { name: 'Back to learning' })).toHaveAttribute('href', '/chapters');
  });
});
