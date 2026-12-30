import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';

// /exam-prep/predictor reads data/ipm-predictor.json. Grade 4 is used for the
// detail view because its prediction has every section (focus areas, always /
// frequently / rarely appears, years analysed).

async function openPredictor(page: Page): Promise<void> {
  await page.goto('/exam-prep/predictor', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'IPM exam predictor' })).toBeVisible({ timeout: 20_000 });
  await waitForDataLoad(page);
}

function gradeButton(page: Page, grade: number) {
  return page.getByRole('group', { name: 'Pick a grade' }).getByRole('button', { name: new RegExp(`^Grade ${grade}\\b`) });
}

/** Choose a grade and wait for its analysis card. */
async function openGrade(page: Page, grade: number): Promise<void> {
  // A tap that lands before the page has hydrated does nothing, so tap again until it takes
  await expect(async () => {
    if ((await gradeButton(page, grade).getAttribute('aria-pressed')) !== 'true') await gradeButton(page, grade).click();
    await expect(gradeButton(page, grade)).toHaveAttribute('aria-pressed', 'true', { timeout: 3_000 });
  }).toPass({ timeout: 45_000 });
  await expect(page.getByRole('heading', { name: `Grade ${grade} analysis` })).toBeVisible({ timeout: 20_000 });
}

test.describe('IPM Predictor — page load', () => {
  test('shows heading and data stats', async ({ authenticatedPage: page }) => {
    await openPredictor(page);
    await expect(page.getByText(/questions analysed · 10\+ years of data/i).first()).toBeVisible();
    await expect(page.getByText("Know what's coming before the exam!")).toBeVisible();
  });

  test('grade selector buttons visible (Grades 2 to 9)', async ({ authenticatedPage: page }) => {
    await openPredictor(page);
    const group = page.getByRole('group', { name: 'Pick a grade' });
    await expect(group.getByRole('button')).toHaveCount(8);
    for (let g = 2; g <= 9; g++) {
      await expect(gradeButton(page, g)).toBeVisible();
      await expect(gradeButton(page, g)).toHaveAttribute('aria-pressed', 'false');
    }
  });
});

test.describe('IPM Predictor — overview (no grade selected)', () => {
  test('shows grade cards with question counts', async ({ authenticatedPage: page }) => {
    await openPredictor(page);
    const card = page.getByRole('button', { name: /^Grade 4 prediction/ });
    await expect(card).toBeVisible({ timeout: 15_000 });
    await expect(card).toContainText(/\d+ Qs analysed · \d+ years/);
    // The grade buttons carry the counts too
    await expect(gradeButton(page, 4)).toContainText(/\d+ Qs/);
  });

  test('shows strategic insights section', async ({ authenticatedPage: page }) => {
    await openPredictor(page);
    await expect(page.getByRole('heading', { name: 'Strategic insights' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Key finding', { exact: true })).toBeVisible();
    await expect(page.getByText('Top tips', { exact: true })).toBeVisible();
  });
});

test.describe('IPM Predictor — grade detail view', () => {
  test('selecting a grade shows topic frequency chart', async ({ authenticatedPage: page }) => {
    await openPredictor(page);
    await openGrade(page, 4);

    await expect(page.getByRole('heading', { name: 'Topic frequency' })).toBeVisible();
    const chart = page.getByRole('list', { name: 'How often each topic comes up' });
    await expect(chart.getByRole('listitem').first()).toBeVisible();
    await expect(chart.getByText(/^\d+% · \d+ questions$/).first()).toBeVisible();
  });

  test('shows overview stats (questions, years, topics)', async ({ authenticatedPage: page }) => {
    await openPredictor(page);
    await openGrade(page, 4);

    for (const label of ['Questions', 'Years', 'Topics']) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }
  });

  test('shows Always/Frequently/Rarely appears sections', async ({ authenticatedPage: page }) => {
    await openPredictor(page);
    await openGrade(page, 4);

    for (const heading of ['Always appears', 'Frequently appears', 'Rarely appears']) {
      await expect(page.getByText(heading, { exact: true })).toBeVisible();
    }
  });

  test('shows the Focus on these topics section', async ({ authenticatedPage: page }) => {
    await openPredictor(page);
    await openGrade(page, 4);

    const heading = page.getByRole('heading', { name: 'Focus on these topics' });
    await expect(heading).toBeVisible();
    await expect(page.locator('section').filter({ has: heading }).getByRole('listitem').first()).toBeVisible();
  });

  test('clicking same grade deselects it (back to overview)', async ({ authenticatedPage: page }) => {
    await openPredictor(page);
    await openGrade(page, 4);

    await gradeButton(page, 4).click();
    await expect(gradeButton(page, 4)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('heading', { name: 'Grade 4 analysis' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Strategic insights' })).toBeVisible({ timeout: 15_000 });
  });
});

test.describe('IPM Predictor — no errors', () => {
  test('page loads without JS errors', async ({ authenticatedPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await openPredictor(page);
    await expect(page.getByRole('heading', { name: 'Strategic insights' })).toBeVisible({ timeout: 15_000 });

    expect(errors).toHaveLength(0);
  });
});
