import { test, expect } from '../fixtures/auth';
import { waitForDataLoad } from '../helpers/wait';

// /chapters is Practise → By topic: "Pick a topic to practise". It is the shared
// topic list plus a grade picker and nothing else: no greeting, hearts, gems or
// test cards (tests live under Practise → Tests).

test.describe('By topic (/chapters) — page load', () => {
  test('shows the title, the grade and a back arrow to Practise', async ({ authenticatedPage: page }) => {
    await page.goto('/chapters', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(
      page.getByRole('heading', { level: 1, name: 'Pick a topic to practise' }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('header').getByText('Grade 4', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to Practise' })).toHaveAttribute('href', '/practice');
  });

  test('lists the topics, each a link to its topic page', async ({ authenticatedPage: page }) => {
    await page.goto('/chapters', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    // The shared topic list: a group heading, then one link per topic
    await expect(page.getByRole('heading', { name: 'Exam topics' })).toBeVisible({ timeout: 10_000 });
    expect(await page.locator('a[href^="/topic/"]').count()).toBeGreaterThan(0);
  });

  test('each topic row says where the child is', async ({ authenticatedPage: page }) => {
    await page.goto('/chapters', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    // Once progress has arrived, a row carries a band and a meter.
    const firstRow = page.locator('a[href^="/topic/"]').first();
    await expect(firstRow).toBeVisible({ timeout: 10_000 });
    await expect(
      firstRow.getByText(/^(Not started|Keep practising|Getting there|Strong|Mastered)$/),
    ).toBeVisible({ timeout: 15_000 });
    await expect(firstRow.getByRole('img', { name: /% done$/ })).toBeVisible();
  });

  test('the old hub furniture is gone', async ({ authenticatedPage: page }) => {
    await page.goto('/chapters', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { name: 'Exam topics' })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/what shall we practice/i)).toHaveCount(0);
    await expect(page.getByText(/syllabus coverage/i)).toHaveCount(0);
    await expect(page.getByText(/recommended for you/i)).toHaveCount(0);
    // Tests have their own screen: no test cards here.
    await expect(page.locator('main a[href^="/test"]')).toHaveCount(0);
  });
});

test.describe('By topic (/chapters) — grade picker', () => {
  test('the picker starts on the child\'s own grade', async ({ authenticatedPage: page }) => {
    await page.goto('/chapters', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const picker = page.locator('[data-testid="chapters-grade"]');
    await expect(picker).toBeVisible({ timeout: 10_000 });
    await expect(picker).toHaveValue('4');
    await expect(picker.locator('option')).toHaveCount(8);
    await expect(picker.locator('option:checked')).toHaveText('Grade 4 (my grade)');
  });

  test('picking another grade shows that grade\'s topics', async ({ authenticatedPage: page }) => {
    await page.goto('/chapters', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const picker = page.locator('[data-testid="chapters-grade"]');
    await expect(picker).toBeVisible({ timeout: 10_000 });
    // A choice made before the page has hydrated changes only the select, so choose again until the page follows
    await expect(async () => {
      await picker.selectOption('5');
      await expect(page.locator('header').getByText('Grade 5', { exact: true })).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 45_000 });
    await expect(page.locator('a[href^="/topic/gr5_"]').first()).toBeVisible();
  });

  test('every topic is open: nothing is locked behind earlier topics', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/chapters', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { name: 'Exam topics' })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/complete previous topics/i)).toHaveCount(0);
    // At most one topic is the suggested one
    const suggested = await page
      .locator('a[href^="/topic/"]')
      .filter({ hasText: /Start here|Keep going/ })
      .count();
    expect(suggested).toBeLessThanOrEqual(1);
  });
});

test.describe('By topic (/chapters) — opening a topic', () => {
  test('a topic row opens its topic page, where "Do" starts with Practise', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/chapters', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    // Topic rows are links to /topic/<nodeId>
    const topicRow = page.locator('a[href^="/topic/"]').first();
    await expect(topicRow).toBeVisible({ timeout: 10_000 });
    await topicRow.click();
    await page.waitForURL(/\/topic\/[a-z0-9_]+/, { timeout: 15_000 });

    const practise = page.locator('[data-testid="topic-practise"] a');
    await expect(practise).toBeVisible({ timeout: 10_000 });
    await expect(practise).toHaveAttribute('href', /^\/practice\//);
  });

  test('page has no JS errors', async ({ authenticatedPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/chapters', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    expect(errors).toHaveLength(0);
  });
});
