import { test, expect } from '../fixtures/auth';
import { waitForDataLoad } from '../helpers/wait';

// Progress is the child's own page: one hero (how many topics are mastered),
// "My topics" grouped by band, "Lately", "This week", then how ready they are
// for the exam and two links (slips to watch for, share with a parent).

const BANDS = ['Not started', 'Keep practising', 'Getting there', 'Strong', 'Mastered'];
// The heading starts with the band's emoji, then "<band>: <count>".
const BAND_HEADING = new RegExp(`(${BANDS.join('|')}): \\d+$`);

test.describe('Progress — header and hero', () => {
  test('shows the heading with the student name and grade', async ({ authenticatedPage: page }) => {
    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { level: 1, name: 'My progress' })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('header').getByText(/aarav.*· Grade 4/i)).toBeVisible({ timeout: 15_000 });
  });

  test('"My progress | League" switch links to the leaderboard', async ({ authenticatedPage: page }) => {
    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const sections = page.getByRole('navigation', { name: 'Progress sections' });
    await expect(sections).toBeVisible({ timeout: 15_000 });
    await expect(sections.locator('[aria-current="page"]')).toHaveText('My progress');
    await expect(sections.getByRole('link', { name: 'League' })).toHaveAttribute('href', '/leaderboard');
  });

  test('hero says how many topics are mastered', async ({ authenticatedPage: page }) => {
    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const hero = page.getByRole('region', { name: 'Topics mastered' });
    await expect(hero).toBeVisible({ timeout: 15_000 });
    await expect(hero.getByRole('heading', { level: 2 })).toBeVisible();

    // A child who has practised sees three chips; a brand-new one sees a way to start.
    const chips = hero.getByText(/^\d+ solved$/);
    const start = hero.getByRole('link', { name: /Start practising/ });
    await expect(chips.or(start).first()).toBeVisible();
    if (await chips.isVisible()) {
      await expect(hero.getByText(/^\d+% right$/)).toBeVisible();
      await expect(hero.getByText(/^(\d+ day streak|No streak yet)$/)).toBeVisible();
    }
  });
});

test.describe('Progress — my topics', () => {
  test('topics are grouped by band, each band with its count', async ({ authenticatedPage: page }) => {
    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { level: 2, name: 'My topics' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Tap a topic to practise it.')).toBeVisible();

    const bandHeadings = page.getByRole('heading', { level: 3 });
    const count = await bandHeadings.count();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(BANDS.length);
    for (let i = 0; i < count; i++) {
      await expect(bandHeadings.nth(i)).toHaveText(BAND_HEADING);
    }
  });

  test('the count on a band matches the topics under it', async ({ authenticatedPage: page }) => {
    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const firstBand = page.getByRole('heading', { level: 3 }).first();
    await expect(firstBand).toBeVisible({ timeout: 15_000 });

    const said = Number(((await firstBand.textContent()) ?? '').replace(/\D/g, ''));
    const listed = await firstBand.locator('xpath=following-sibling::ul[1]/li').count();
    expect(listed).toBe(said);
  });

  test('a topic tile says how it is going and links into the app', async ({ authenticatedPage: page }) => {
    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const firstBand = page.getByRole('heading', { level: 3 }).first();
    await expect(firstBand).toBeVisible({ timeout: 15_000 });

    const tile = firstBand.locator('xpath=following-sibling::ul[1]/li').first().getByRole('link');
    await expect(tile).toHaveAttribute('href', /^\/(topic|practice)\//);
    await expect(tile).toContainText(/\d+ of \d+ right|Tap to start/);
  });
});

test.describe('Progress — this week and more', () => {
  test('"This week" shows the questions answered each day', async ({ authenticatedPage: page }) => {
    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { level: 2, name: 'This week' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Questions you answered each day')).toBeVisible();
  });

  // The exam-readiness score is hidden until it is rebuilt (EXAM_READINESS unset,
  // src/lib/examReadiness.ts): plain facts stand in its place.
  test('shows plain facts, not an exam-readiness score (once the child has practised)', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('region', { name: 'Topics mastered' })).toBeVisible({ timeout: 15_000 });
    const hasPractised = await page.getByText(/^\d+ solved$/).isVisible();
    test.skip(!hasPractised, 'This student has not practised yet: no facts card');

    const facts = page.getByTestId('progress-facts');
    await expect(facts).toBeVisible();
    await expect(facts.getByText(/^\d+ of \d+ topics? started$/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'How ready am I for the exam?' })).toHaveCount(0);
    await expect(page.getByRole('img', { name: /^\d+ out of 100$/ })).toHaveCount(0);
  });

  test('links to "Slips to watch for" and "Share with a parent"', async ({ authenticatedPage: page }) => {
    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const slips = page.locator('main a[href="/learn/mistakes"]');
    await expect(slips).toBeVisible({ timeout: 15_000 });
    await expect(slips).toContainText('Slips to watch for');

    const share = page.locator('main a[href="/progress/report"]');
    await expect(share).toContainText('Share with a parent');
  });

  test('the old dashboard sections are gone', async ({ authenticatedPage: page }) => {
    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('region', { name: 'Topics mastered' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/topic mastery/i)).toHaveCount(0);
    await expect(page.getByText(/areas to strengthen/i)).toHaveCount(0);
    await expect(page.getByText(/\bweak(est|ness)?\b/i)).toHaveCount(0);
  });
});

test.describe('Progress — report', () => {
  test('"Share with a parent" opens the report', async ({ authenticatedPage: page }) => {
    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await page.locator('main a[href="/progress/report"]').click();
    await page.waitForURL(/\/progress\/report$/, { timeout: 15_000 });
    await waitForDataLoad(page);

    await expect(
      page.getByRole('heading', { level: 1, name: /aarav.*'s report/i }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('progress page has no JS errors', async ({ authenticatedPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    expect(errors).toHaveLength(0);
  });
});
