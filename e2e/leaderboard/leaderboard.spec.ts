import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';

// The League screen (/leaderboard). Opening it places the child in this week's
// league (ensureCurrentWeekLeague), so the league card and the child's own row
// are always there, even for a brand-new child.

const TIER = /^(Bronze|Silver|Gold|Diamond|Champion) League$/;

async function openLeague(page: Page): Promise<void> {
  await page.goto('/leaderboard', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'League', exact: true })).toBeVisible({ timeout: 30_000 });
  await waitForDataLoad(page);
  // The league card has loaded
  await expect(page.getByText(TIER).first()).toBeVisible({ timeout: 30_000 });
}

function tab(page: Page, name: 'This Week' | 'Last Week' | 'All Time') {
  return page.getByRole('button', { name, exact: true });
}

test.describe('Leaderboard — page load', () => {
  test('shows the League heading', async ({ authenticatedPage: page }) => {
    await openLeague(page);
    await expect(page.getByText('Earn XP and get promoted!')).toBeVisible();
  });

  test('shows the league name and the child\'s rank', async ({ authenticatedPage: page }) => {
    await openLeague(page);
    await expect(page.getByText(TIER).first()).toBeVisible();
    await expect(page.getByText(/^#\d+ of \d+ · [\d,]+ XP this week$/)).toBeVisible();
  });

  test('shows the XP earned this week', async ({ authenticatedPage: page }) => {
    await openLeague(page);
    await expect(page.getByText(/[\d,]+ XP this week/)).toBeVisible();
  });

  test('shows the tier', async ({ authenticatedPage: page }) => {
    await openLeague(page);
    await expect(page.getByText(/^Tier [1-5]\/5$/)).toBeVisible();
  });
});

test.describe('Leaderboard — tabs', () => {
  test('three tabs visible: This Week, Last Week, All Time', async ({ authenticatedPage: page }) => {
    await openLeague(page);
    for (const name of ['This Week', 'Last Week', 'All Time'] as const) {
      await expect(tab(page, name)).toBeVisible();
    }
  });

  test('This Week tab is active by default', async ({ authenticatedPage: page }) => {
    await openLeague(page);
    await expect(tab(page, 'This Week')).toHaveAttribute('aria-pressed', 'true');
    await expect(tab(page, 'Last Week')).toHaveAttribute('aria-pressed', 'false');
    await expect(tab(page, 'All Time')).toHaveAttribute('aria-pressed', 'false');
  });

  test('Last Week shows the awards, last week\'s table or the kind empty state', async ({
    authenticatedPage: page,
  }) => {
    await openLeague(page);
    await tab(page, 'Last Week').click();
    await expect(tab(page, 'Last Week')).toHaveAttribute('aria-pressed', 'true');

    await expect(
      page.getByRole('heading', { name: 'Your awards' })
        .or(page.getByRole('heading', { name: /^Last week — .+ League$/ }))
        .or(page.getByRole('heading', { name: "You weren't in a league last week" }))
        .or(page.getByRole('heading', { name: 'No last-week data yet' }))
        .first(),
    ).toBeVisible({ timeout: 20_000 });
  });

  test('All Time lists lifetime XP', async ({ authenticatedPage: page }) => {
    await openLeague(page);
    await tab(page, 'All Time').click();
    await expect(tab(page, 'All Time')).toHaveAttribute('aria-pressed', 'true');

    await expect(page.getByText(/[\d,]+ lifetime XP/).first()).toBeVisible({ timeout: 20_000 });
  });
});

test.describe('Leaderboard — member list', () => {
  test('member rows show rank, name and XP', async ({ authenticatedPage: page }) => {
    await openLeague(page);
    // The child is always a member: their row is a button with their rank and XP
    const myRow = page.getByRole('button', { name: /\(you\)/ });
    await expect(myRow).toBeVisible();
    await expect(myRow).toContainText(/#\d+/);
    await expect(myRow).toContainText(/[\d,]+ XP/);
  });

  test('the child\'s own row is marked "(you)"', async ({ authenticatedPage: page }) => {
    await openLeague(page);
    await expect(page.getByRole('button', { name: /\(you\)/ })).toHaveCount(1);
  });

  test('the top three get a numbered rosette with "#n" for screen readers', async ({ authenticatedPage: page }) => {
    await openLeague(page);
    const rows = page.getByRole('button', { name: /^#\d+/ });
    const count = Math.min(3, await rows.count());
    expect(count).toBeGreaterThan(0);
    for (let place = 1; place <= count; place++) {
      // The rosette shows the number; "#n" is read out (sr-only)
      await expect(rows.nth(place - 1)).toHaveAccessibleName(new RegExp(`^#${place}\\b`));
      await expect(rows.nth(place - 1).getByText(String(place), { exact: true })).toBeVisible();
    }
  });
});

test.describe('Leaderboard — zone indicators', () => {
  test('the league card says where the child stands', async ({ authenticatedPage: page }) => {
    await openLeague(page);
    await expect(
      page.getByText(
        /^(Promotion zone! Keep it up!|A few more questions will keep you in this league!|Mid-table — push for promotion!|You can climb higher!)$/,
      ),
    ).toBeVisible();
  });
});

test.describe('Leaderboard — error & empty states', () => {
  test('page loads without JavaScript errors', async ({ authenticatedPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await openLeague(page);

    expect(errors).toHaveLength(0);
  });
});
