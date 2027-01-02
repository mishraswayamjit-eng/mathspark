import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';

// /learn/examples/<id> ("Sparky explains"): the question card with its options,
// "Show all" and "Watch Sparky solve it" before it starts, then the numbered
// steps, the answer, a trap warning when the example has one, and the ways on
// ("Home", "More examples"). The examples hub always lists something: a grade
// with no examples of its own (Grade 4) opens on every grade.

/** Open the examples hub, then the first example. Returns its id. */
async function openFirstExample(page: Page): Promise<string> {
  await page.goto('/learn/examples', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: 'Sparky explains' })).toBeVisible({ timeout: 30_000 });
  await waitForDataLoad(page);

  const exampleLink = page.locator('a[href^="/learn/examples/"]').first();
  await expect(exampleLink).toBeVisible({ timeout: 30_000 });
  await exampleLink.click();
  await page.waitForURL(/\/learn\/examples\/[^/?]+$/, { timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Watch Sparky solve it' })).toBeVisible({ timeout: 30_000 });
  return new URL(page.url()).pathname.split('/').pop()!;
}

/** The numbered steps of the working (the first <ol>: the stage comes before the side pane). */
function steps(page: Page) {
  return page.locator('ol').first().locator(':scope > li');
}

interface ExampleDetail {
  difficulty: string;
  grade: number;
  options: { id: string; text: string }[];
  stepByStep: { stepNumber: number }[];
  correctAnswer: string;
  trapWarning?: { exists: boolean };
}

async function fetchExample(page: Page, id: string): Promise<ExampleDetail> {
  const res = await page.request.get(`/api/worked-examples?id=${encodeURIComponent(id)}`);
  expect(res.ok()).toBe(true);
  return ((await res.json()) as { example: ExampleDetail }).example;
}

test.describe('Worked Example Detail — page load', () => {
  test('shows the topic and grade, and the difficulty', async ({ authenticatedPage: page }) => {
    const id = await openFirstExample(page);
    const ex = await fetchExample(page, id);
    await expect(page.getByRole('heading', { level: 1, name: 'Sparky explains' })).toBeVisible();
    await expect(page.getByText(`Grade ${ex.grade}`, { exact: false }).first()).toBeVisible();
    await expect(page.getByText(ex.difficulty, { exact: true }).first()).toBeVisible();
  });

  test('shows the question card with its options', async ({ authenticatedPage: page }) => {
    const id = await openFirstExample(page);
    const ex = await fetchExample(page, id);
    await expect(page.getByText(/^Question/).first()).toBeVisible();
    // One list item per option, each with its letter
    for (const opt of ex.options) {
      await expect(page.getByRole('listitem').filter({ has: page.getByText(opt.id, { exact: true }) }).first()).toBeVisible();
    }
  });

  test('shows "Watch Sparky solve it" and "Show all" before it starts', async ({ authenticatedPage: page }) => {
    await openFirstExample(page);
    const bar = page.getByRole('group', { name: 'Example buttons' });
    await expect(bar.getByRole('button', { name: 'Watch Sparky solve it' })).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Show all', exact: true })).toBeVisible();
  });
});

test.describe('Worked Example Detail — solution reveal', () => {
  test('"Show all" shows every step and the answer', async ({ authenticatedPage: page }) => {
    const id = await openFirstExample(page);
    const ex = await fetchExample(page, id);
    await page.getByRole('button', { name: 'Show all', exact: true }).click();

    // The steps are the first numbered list on the page (the quick hints come after, beside it)
    await expect(steps(page)).toHaveCount(ex.stepByStep.length, { timeout: 10_000 });
    await expect(page.getByText(`Answer: ${ex.correctAnswer}`, { exact: true })).toBeVisible();
    // The start buttons give way to where to go next
    await expect(page.getByRole('button', { name: 'Watch Sparky solve it' })).toHaveCount(0);
  });

  test('"Watch Sparky solve it" starts the steps', async ({ authenticatedPage: page }) => {
    await openFirstExample(page);
    await page.getByRole('button', { name: 'Watch Sparky solve it' }).click();
    await expect(page.getByText("Sparky's thinking...", { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(steps(page).first()).toBeVisible({ timeout: 20_000 });
  });

  test('the trap warning shows when the example has one', async ({ authenticatedPage: page }) => {
    const id = await openFirstExample(page);
    const ex = await fetchExample(page, id);
    await page.getByRole('button', { name: 'Show all', exact: true }).click();
    await expect(page.getByText(`Answer: ${ex.correctAnswer}`, { exact: true })).toBeVisible();

    const trap = page.getByText('Trap warning!', { exact: true });
    if (ex.trapWarning?.exists) {
      await expect(trap).toBeVisible();
    } else {
      await expect(trap).toHaveCount(0);
    }
  });

  test('"More examples" goes back to the examples hub', async ({ authenticatedPage: page }) => {
    await openFirstExample(page);
    const more = page.getByRole('link', { name: 'More examples' }).first();
    await expect(more).toBeVisible();
    await more.click();
    await page.waitForURL(/\/learn\/examples$/, { timeout: 30_000 });
    await expect(page.getByRole('heading', { level: 1, name: 'Sparky explains' })).toBeVisible();
  });
});

test.describe('Worked Example Detail — error handling', () => {
  // A 404 is "no such example" (a way back to the list), not a failed load: retrying it
  // would only fail again. A request that does not come back gets "That didn't load." + Try again.
  test('an unknown example id gets a kind message and a way back to the list', async ({ authenticatedPage: page }) => {
    await page.goto('/learn/examples/invalid-id-12345', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /couldn.t find that example/i })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('link', { name: 'See all examples' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to examples' })).toBeVisible();
  });
});
