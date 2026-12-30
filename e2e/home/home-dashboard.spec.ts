import { test, expect } from '../fixtures/auth';
import { waitForDataLoad } from '../helpers/wait';

// Home ("Today") is one path: a single "Next up for you" card, a line of stats,
// then a short "Then" list that always ends with the Daily challenge.
// "Your topics" and the recent activity list live on the Progress page now.

test.describe('Home — header and stats', () => {
  test('shows a greeting with the student name', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(
      page.getByRole('heading', { level: 1, name: /good (morning|afternoon|evening), aarav/i }),
    ).toBeVisible({ timeout: 15_000 });
    // The line above the greeting (the rail's profile link also says "Grade 4", hidden on a phone)
    await expect(page.getByRole('main').getByText(/^Grade 4 · /)).toBeVisible();
  });

  test('header avatar links to the profile', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const avatar = page.getByRole('link', { name: 'Your profile' }).first();
    await expect(avatar).toBeVisible({ timeout: 10_000 });
    await expect(avatar).toHaveAttribute('href', '/profile');
  });

  test('stats line shows today\'s XP and a link to the league', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    // The XP pill always shows ("0 XP" when there is none yet).
    await expect(page.getByText(/^\d+ XP$/).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('a[href="/leaderboard"]').first()).toBeVisible();
  });
});

test.describe('Home — one path', () => {
  test('has exactly one "Next up for you" card with one button', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const nextUp = page.getByRole('region', { name: 'What to do next' });
    await expect(nextUp).toHaveCount(1, { timeout: 10_000 });
    await expect(nextUp.getByText('Next up for you')).toBeVisible();
    await expect(nextUp.getByRole('heading', { level: 2 })).toBeVisible();
    // One way forward: a single link that stays inside the app.
    await expect(nextUp.getByRole('link')).toHaveCount(1);
    await expect(nextUp.getByRole('link')).toHaveAttribute('href', /^\//);
  });

  test('"Then" list follows, ending with the Daily challenge', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const then = page.getByRole('region', { name: 'Then' });
    await expect(then.getByRole('heading', { level: 2, name: 'Then' })).toBeVisible({ timeout: 10_000 });

    const daily = then.locator('a[href="/practice/daily"]');
    await expect(daily).toHaveCount(1);
    await expect(daily).toContainText('Daily challenge');
    // It is always the last row.
    await expect(then.getByRole('link').last()).toHaveAttribute('href', '/practice/daily');
  });

  test('"Then" holds at most three rows before the Daily challenge', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const then = page.getByRole('region', { name: 'Then' });
    await expect(then).toBeVisible({ timeout: 10_000 });
    const rows = await then.locator('[data-plan-id]').count();
    expect(rows).toBeLessThanOrEqual(3);
  });

  test('the old Home sections are gone', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('region', { name: 'Then' })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Today's Plan")).toHaveCount(0);
    await expect(page.getByText(/^your topics$/i)).toHaveCount(0);
    await expect(page.getByText(/^recent activity$/i)).toHaveCount(0);
    await expect(page.getByText('Quick Practice')).toHaveCount(0);
  });

  test('a ticked "Then" row is still ticked after a reload', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    // Wait for the list itself, then see whether this child has any plan rows
    // (a brand-new child can have only the Daily challenge, which is never ticked)
    await expect(page.getByRole('region', { name: 'Then' })).toBeVisible({ timeout: 10_000 });
    const firstRow = page.locator('[data-plan-id]').first();
    test.skip(
      (await page.locator('[data-plan-id]').count()) === 0,
      'Nothing in "Then" besides the Daily challenge for this student',
    );

    const id = await firstRow.getAttribute('data-plan-id');
    await page.evaluate((planId) => {
      const key = `mathspark_plan_done_${new Date().toDateString()}`;
      localStorage.setItem(key, JSON.stringify([planId]));
    }, id);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator(`[data-plan-id="${id}"]`)).toHaveAttribute('data-done', 'true', {
      timeout: 10_000,
    });
  });
});

test.describe('Home — no JS errors', () => {
  test('page loads without JavaScript errors', async ({ authenticatedPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    expect(errors).toHaveLength(0);
  });
});
