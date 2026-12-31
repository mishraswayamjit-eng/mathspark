import { test, expect } from '../fixtures/auth';
import { waitForDataLoad } from '../helpers/wait';

// The report a child makes for a parent. Same bands, words and counts as the
// child's own Progress page.

test.describe('Progress Report — /progress/report', () => {
  test('header names the student, the grade and today\'s date', async ({ authenticatedPage: page }) => {
    await page.goto('/progress/report', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(
      page.getByRole('heading', { level: 1, name: /aarav.*'s report/i }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('header').getByText(/^Grade 4 · \d{1,2} \w+ \d{4}$/)).toBeVisible();
  });

  test('"At a glance" shows the four quick stats', async ({ authenticatedPage: page }) => {
    await page.goto('/progress/report', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const glance = page.getByRole('region', { name: 'At a glance' });
    await expect(glance).toBeVisible({ timeout: 15_000 });
    for (const stat of ['Solved', 'Right', 'Day streak', 'Mastered']) {
      await expect(glance.getByText(stat, { exact: true })).toBeVisible();
    }
  });

  // The exam-readiness score is hidden until it is rebuilt (EXAM_READINESS unset,
  // src/lib/examReadiness.ts): plain facts stand in its place.
  test('shows topics and tests, not an exam-readiness score', async ({ authenticatedPage: page }) => {
    await page.goto('/progress/report', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { level: 2, name: 'Topics and tests' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('report-facts').getByText(/^\d+ of \d+ topics? started$/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Exam readiness' })).toHaveCount(0);
    await expect(page.getByRole('img', { name: /^\d+ out of 100$/ })).toHaveCount(0);
  });

  test('shows this week and what to do this week', async ({ authenticatedPage: page }) => {
    await page.goto('/progress/report', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { level: 2, name: 'This week', exact: true }).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Questions answered each day')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'What to do this week' })).toBeVisible();
  });

  test('speaks kindly about what needs practice', async ({ authenticatedPage: page }) => {
    await page.goto('/progress/report', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('region', { name: 'At a glance' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/\b(weak(est|ness)?|failed|wrong|incorrect)\b/i)).toHaveCount(0);
  });

  test('the copy button says the link was copied (or shows the link)', async ({ authenticatedPage: page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {
      /* not every browser has these permissions: the page then shows the link instead */
    });
    await page.goto('/progress/report', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const copy = page.getByRole('button', { name: 'Copy the link for your parent' });
    await expect(copy).toBeVisible({ timeout: 15_000 });
    await copy.click();

    // Copied, or (no clipboard) the link shown to copy by hand. It points at the parent's view.
    const copied = page.getByRole('button', { name: 'Link copied' });
    const shownLink = page.getByText(/\/parent\/student_001$/);
    await expect(copied.or(shownLink).first()).toBeVisible({ timeout: 5_000 });
  });

  test('"Back to my progress" returns to Progress', async ({ authenticatedPage: page }) => {
    // Arrive from Progress, as a child does, so "back" has somewhere to go.
    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);
    await page.locator('main a[href="/progress/report"]').click();
    await page.waitForURL(/\/progress\/report$/, { timeout: 15_000 });
    await waitForDataLoad(page);

    // The header arrow and the button at the foot do the same thing.
    const back = page.getByRole('button', { name: 'Back to my progress' });
    await expect(back).toHaveCount(2, { timeout: 15_000 });
    await back.last().click();
    await page.waitForURL(/\/progress$/, { timeout: 15_000 });
  });
});
