import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';

// The skill drills hub (/practice/skill-drill): topic rows grouped by family,
// each with one square per level (L1 to L5). A square shows a star, a tick, a
// lock or the level's number as a drawn icon; its state is spoken through
// sr-only text ("Warm-up: ready to start", "...: locked", "...: not for your
// grade"), which is what these tests read.

async function openHub(page: Page): Promise<void> {
  await page.goto('/practice/skill-drill', { waitUntil: 'domcontentloaded' });
  await waitForDataLoad(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Skill drills', exact: true })).toBeVisible({ timeout: 20_000 });
}

function topicLinks(page: Page) {
  return page.locator('a[href^="/practice/skill-drill/"]');
}

test.describe('Skill Drills Hub — page load', () => {
  test('shows heading and topic count', async ({ authenticatedPage: page }) => {
    await openHub(page);

    const subtitle = page.getByText(/^\d+ topics · master step by step$/);
    await expect(subtitle).toBeVisible();
    // The count matches the topic rows on the page
    const shown = Number(/^(\d+)/.exec((await subtitle.textContent()) ?? '')?.[1]);
    await expect(topicLinks(page)).toHaveCount(shown);
  });

  test('shows the five levels', async ({ authenticatedPage: page }) => {
    await openHub(page);

    await expect(page.getByRole('heading', { name: 'The five levels' })).toBeVisible();
    const levels = page.getByRole('list', { name: 'The five levels' }).getByRole('listitem');
    await expect(levels).toHaveCount(5);
    for (let i = 1; i <= 5; i++) {
      await expect(levels.nth(i - 1)).toContainText(`Level ${i}`);
    }
  });
});

test.describe('Skill Drills Hub — topic cards', () => {
  test('shows topic rows under family headings', async ({ authenticatedPage: page }) => {
    await openHub(page);

    await expect(topicLinks(page).first()).toBeVisible();
    const familyHeadings = page.locator('section[aria-labelledby^="drill-family-"] h2');
    expect(await familyHeadings.count()).toBeGreaterThan(0);
    await expect(familyHeadings.first()).toHaveText(/\S/);
  });

  test('each topic row has five level squares that say their state', async ({ authenticatedPage: page }) => {
    await openHub(page);

    const first = topicLinks(page).first();
    await expect(first).toBeVisible();
    // Five squares, each spoken as "<level>: <state>"
    const states = first.locator('.sr-only').filter({
      hasText: /: (mastered|passed|started|ready to start|locked|not for your grade)$/,
    });
    await expect(states).toHaveCount(5);
    // The lowest level this child is shown is always open
    await expect(first).toHaveAccessibleName(/: (ready to start|started|passed|mastered)\b/);
  });

  test('clicking a topic row opens its highest open level', async ({ authenticatedPage: page }) => {
    await openHub(page);

    const first = topicLinks(page).first();
    const href = (await first.getAttribute('href')) ?? '';
    expect(href).toMatch(/^\/practice\/skill-drill\/[^/]+\/L[1-5]$/);

    await first.click();
    await page.waitForURL(href, { timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
  });
});

test.describe('Skill Drills Hub — localStorage progress', () => {
  test('saved progress is read back into the level squares', async ({ authenticatedPage: page }) => {
    await openHub(page);
    // For a child with no progress the row opens its lowest level
    const href = (await topicLinks(page).first().getAttribute('href')) ?? '';
    const [, , , topicId, levelId] = href.split('/');
    expect(levelId).toMatch(/^L[1-5]$/);

    // A best score of 9/10 on that level counts as mastered
    await page.evaluate(({ id, level }) => {
      localStorage.setItem(
        'mathspark_drill_progress',
        JSON.stringify({ [id]: { [level]: { bestScore: 9, sessions: { '1': 9 } } } }),
      );
    }, { id: topicId, level: levelId });
    await openHub(page);

    const row = page.locator(`a[href^="/practice/skill-drill/${topicId}/"]`);
    await expect(row.locator('.sr-only').filter({ hasText: /: mastered$/ })).toHaveCount(1);
    // The row's summary counts it ("1" and a star, read as "mastered")
    await expect(row.locator('.sr-only').filter({ hasText: /^\s*mastered$/ })).toHaveCount(1);
  });
});

test.describe('Skill Drills Hub — no errors', () => {
  test('page has no JS errors', async ({ authenticatedPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await openHub(page);

    expect(errors).toHaveLength(0);
  });
});
