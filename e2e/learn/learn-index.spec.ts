import { test, expect } from '../fixtures/auth';
import { TEST_STUDENTS } from '../fixtures/test-students';
import { waitForDataLoad } from '../helpers/wait';

/**
 * Learn tab — /learn
 * The same topic list as Practise → By topic, each row showing where the child
 * is. Grade 5 also gets the way in to Living Maths. The browse-by-kind pages
 * (/learn/lessons, /learn/stories, …) are reached from each topic's page.
 */
test.describe('Learn tab — /learn', () => {
  test('is the topic list', async ({ authenticatedPage: page }) => {
    await page.goto('/learn', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { level: 1, name: 'Learn' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Pick a topic and see how far you are')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Exam topics' })).toBeVisible({ timeout: 10_000 });

    // Each topic opens its topic page, remembering that it was opened from Learn
    const topicLinks = page.locator('a[href^="/topic/"]');
    expect(await topicLinks.count()).toBeGreaterThan(0);
    await expect(topicLinks.first()).toHaveAttribute('href', /\?from=learn$/);
  });

  test('each topic row has a status pill and a meter', async ({ authenticatedPage: page }) => {
    await page.goto('/learn', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const firstRow = page.locator('a[href^="/topic/"]').first();
    await expect(firstRow).toBeVisible({ timeout: 15_000 });
    await expect(
      firstRow.getByText(/^(Not started|Keep practising|Getting there|Strong|Mastered)$/),
    ).toBeVisible({ timeout: 15_000 });
    await expect(firstRow.getByRole('img', { name: /% done$/ })).toBeVisible();
  });

  test('shows the same topics as Practise → By topic', async ({ authenticatedPage: page }) => {
    const topicIds = async (): Promise<string[]> => {
      const hrefs = await page
        .locator('a[href^="/topic/"]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('href') || ''));
      return hrefs.map((h) => h.split('?')[0]);
    };

    await page.goto('/learn', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);
    await expect(page.locator('a[href^="/topic/"]').first()).toBeVisible({ timeout: 15_000 });
    const onLearn = await topicIds();

    await page.goto('/chapters', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);
    await expect(page.locator('a[href^="/topic/"]').first()).toBeVisible({ timeout: 15_000 });
    const onPractise = await topicIds();

    expect(onLearn.length).toBeGreaterThan(0);
    expect(onLearn).toEqual(onPractise);
  });

  test('tapping a topic opens its page with the Learn tab still lit', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/learn', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await page.locator('a[href^="/topic/"]').first().click();
    await page.waitForURL(/\/topic\/[a-z0-9_]+\?from=learn/, { timeout: 15_000 });

    await expect(page.locator('[data-testid="topic-practise"]')).toBeVisible({ timeout: 10_000 });
    await expect(
      page.locator('nav[aria-label="Main"] a[href="/learn"]'),
    ).toHaveAttribute('aria-current', 'page');
  });

  test('the "More ways to learn" rows are gone, and Grade 4 has no Living Maths card', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/learn', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { name: 'Exam topics' })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('heading', { name: 'More ways to learn' })).toHaveCount(0);
    for (const href of ['/learn/lessons', '/learn/hands-on', '/learn/concept-trainer', '/learn/examples', '/learn/stories', '/learn/concept-map']) {
      await expect(page.locator(`main a[href="${href}"]`)).toHaveCount(0);
    }
    // The default test student is in Grade 4; the lessons that move are Grade 5 only.
    await expect(page.locator('[data-testid="learn-living"]')).toHaveCount(0);
  });
});

/**
 * Living Maths — /learn/living and /learn/living/[questionId]
 * Grade 5 only: a home of the topics with animated explanations, grouped by the five
 * topic families, each with its count and a lesson to watch; one page per lesson.
 */
test.describe('Living Maths — Grade 5', () => {
  test.use({ studentProfile: TEST_STUDENTS.student_test_gr5 });

  test('Learn shows the Living Maths card, which opens the Living Maths home', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/learn', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const card = page.locator('[data-testid="learn-living"]');
    await expect(card).toBeVisible({ timeout: 15_000 });
    await expect(card).toContainText('Living Maths');
    await expect(card).toHaveAttribute('href', '/learn/living');
    await expect(card.locator('[data-testid="learn-living-count"]')).toHaveText(
      /^[\d,]+ questions with an animated explanation$/,
    );

    await card.click();
    await page.waitForURL(/\/learn\/living$/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { level: 1, name: 'Living Maths' })).toBeVisible({ timeout: 10_000 });
  });

  test('/learn/living lists the topics by family, each with a count and a lesson to watch', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/learn/living', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { level: 1, name: 'Living Maths' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('link', { name: 'Back to Learn' })).toHaveAttribute('href', '/learn');
    await expect(page.locator('[data-testid="living-total"]')).toContainText(
      /^[\d,]+ Grade 5 questions have an animated explanation/,
    );

    // The five topic families, every Grade 5 topic under one of them.
    await expect(page.locator('[data-testid^="living-family-"]')).toHaveCount(5);
    await expect(page.getByRole('heading', { level: 2, name: 'Parts and percentages' })).toBeVisible();
    const topics = page.locator('[data-testid="living-topic"]');
    await expect(topics).toHaveCount(24);

    // Each topic says how many of its questions have one, and opens a lesson to watch.
    for (const node of ['gr5_fractions', 'gr5_equations', 'gr5_triangles']) {
      const row = page.locator(`[data-testid="living-topic"][data-node="${node}"]`);
      await expect(row.locator('[data-testid="living-topic-count"]')).toHaveText(
        /^[\d,]+ questions? with an animated explanation$/,
      );
      await expect(row.locator('a')).toHaveAttribute('href', /^\/learn\/living\/[^/?]+$/);
      await expect(row).toContainText('Watch one:');
    }
  });

  test('a lesson opens on its own page, with a way back to the list', async ({ authenticatedPage: page }) => {
    await page.goto('/learn/living', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const firstLesson = page.locator('[data-testid="living-topic"] a[href^="/learn/living/"]').first();
    await expect(firstLesson).toBeVisible({ timeout: 15_000 });
    const href = await firstLesson.getAttribute('href');
    await firstLesson.click();
    await page.waitForURL(/\/learn\/living\/[^/]+$/, { timeout: 15_000 });
    expect(new URL(page.url()).pathname).toBe(href);

    await expect(page.getByRole('link', { name: 'Back to Living Maths' })).toHaveAttribute('href', '/learn/living');
    // Lessons are reached from Learn, so the Learn tab stays lit.
    await expect(
      page.locator('nav[aria-label="Main"] a[href="/learn"]'),
    ).toHaveAttribute('aria-current', 'page');
  });

  test('an unknown lesson shows a friendly message and a way back', async ({ authenticatedPage: page }) => {
    await page.goto('/learn/living/not-a-real-lesson', { waitUntil: 'domcontentloaded' });

    await expect(page.getByText(/couldn.t find that lesson/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('link', { name: 'See the lessons' })).toHaveAttribute('href', '/learn/living');
  });
});
