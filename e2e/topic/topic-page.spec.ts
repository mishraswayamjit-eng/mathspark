import { test, expect } from '../fixtures/auth';
import { waitForDataLoad } from '../helpers/wait';
import { TEST_STUDENTS } from '../fixtures/test-students';

/**
 * Topic page — /topic/[nodeId]
 * One page per topic: a standing card (where the child is, and the one next
 * step), then "Watch" (when the topic has something to watch) and "Do", which
 * always starts with Practise.
 */
test.describe('Topic page — /topic/gr5_fractions', () => {
  test('shows the topic name, the standing card and one next step', async ({ authenticatedPage: page }) => {
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { level: 1, name: 'Fractions' })).toBeVisible({
      timeout: 15_000,
    });

    const card = page.getByRole('region', { name: 'Where you are in this topic' });
    await expect(card).toBeVisible();
    await expect(card.getByText('Grade 5', { exact: true })).toBeVisible();

    // Once the child's progress has arrived: one line saying what is next, one button.
    const nextStep = card.locator('[data-testid="topic-next-step"] a');
    await expect(nextStep).toBeVisible({ timeout: 15_000 });
    await expect(nextStep).toHaveText(/Watch now|Start practising|Keep practising|Practise again/);
    await expect(card.getByText(/^Next step: |^You have mastered this!/)).toBeVisible();
  });

  test('"Do" starts with Practise, on this topic only', async ({ authenticatedPage: page }) => {
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const doGroup = page.locator('[data-testid="topic-group-do"]');
    await expect(doGroup.getByRole('heading', { level: 2, name: 'Practise it' })).toBeVisible({ timeout: 15_000 });

    // Practise is the first row and says what the practice is
    const firstRow = doGroup.locator('li').first();
    await expect(firstRow).toHaveAttribute('data-testid', 'topic-practise');
    await expect(firstRow).toContainText(/warm-up → build → challenge → real exam questions/i);

    // It goes to practice on this topic only (the sub-topic is in the link)
    await expect(firstRow.locator('a')).toHaveAttribute('href', /^\/practice\/grade5\?subTopic=fraction/);
  });

  test('"Watch" lists Living Maths, the lesson, solved examples and stories', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const watch = page.locator('[data-testid="topic-group-watch"]');
    await expect(watch.getByRole('heading', { level: 2, name: 'Watch' })).toBeVisible({ timeout: 15_000 });

    await expect(watch.locator('a[href^="/learn/living/"]').first()).toContainText('Watch it move');
    await expect(watch.locator('a[href="/learn/lessons/fractions"]')).toBeVisible();
    await expect(watch.locator('a[href^="/learn/examples?topic=fractions"]')).toBeVisible();
    await expect(watch.locator('a[href="/learn/stories"]')).toBeVisible();
  });

  test('"Do" lists hands-on, the concept trainer, the skill drill and tricks', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const doGroup = page.locator('[data-testid="topic-group-do"]');
    await expect(doGroup).toBeVisible({ timeout: 15_000 });

    await expect(doGroup.locator('a[href^="/learn/hands-on/"]').first()).toBeVisible();
    await expect(doGroup.locator('a[href="/learn/concept-trainer/fractions-g5"]')).toBeVisible();
    await expect(doGroup.locator('a[href^="/practice/skill-drill/fractions_decimals/"]')).toBeVisible();
    await expect(doGroup.locator('a[href^="/learn/strategies?open="]').first()).toBeVisible();
  });

  test('a gap is simply absent: no Flashcards row when no deck is mapped', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.locator('[data-testid="topic-practise"]')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-testid="topic-link-flashcards"]')).toHaveCount(0);
  });

  test('the bottom nav is shown', async ({ authenticatedPage: page }) => {
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(
      page.locator('nav[aria-label="Main"]').getByText('Today', { exact: true }),
    ).toBeVisible({ timeout: 10_000 });
  });

  test('back arrow returns to By topic, or to Learn when opened from Learn', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('link', { name: 'Back to the topics' })).toHaveAttribute('href', '/chapters');

    await page.goto('/topic/gr5_fractions?from=learn', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('link', { name: 'Back to Learn' })).toHaveAttribute('href', '/learn');
  });
});

test.describe('Topic page — other topics', () => {
  test('a topic with a flashcard deck shows Flashcards', async ({ authenticatedPage: page }) => {
    await page.goto('/topic/gr5_percentage', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const flashcards = page.locator('[data-testid="topic-link-flashcards"] a');
    await expect(flashcards).toBeVisible({ timeout: 15_000 });
    await expect(flashcards).toHaveAttribute('href', /^\/flashcards\/session\?deck=pct/);
  });

  test('a Grade 4 chapter topic still starts "Do" with Practise', async ({ authenticatedPage: page }) => {
    await page.goto('/topic/gr4_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const practise = page.locator('[data-testid="topic-practise"] a');
    await expect(practise).toBeVisible({ timeout: 15_000 });
    await expect(practise).toHaveAttribute('href', '/practice/ch07-08');
  });

  test('an unknown topic shows a friendly message and a way back', async ({
    authenticatedPage: page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/topic/not-a-real-topic', { waitUntil: 'domcontentloaded' });

    await expect(page.getByText(/couldn.t find that topic/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('link', { name: 'See all topics' })).toHaveAttribute('href', '/chapters');
    expect(errors).toHaveLength(0);
  });
});

// "Pick a chapter" (Grade 5 topic pages with two or more chapters): an h2
// section in the Practise it stop, "All of <topic>" first, then one row per
// chapter linking to the topic's practice with &chapter=<id>. A practice
// session opened on a chapter names it under the header.
test.describe('Topic page — Pick a chapter', () => {
  test.use({ studentProfile: TEST_STUDENTS.student_test_gr5 });

  test('a Grade 5 topic page offers its chapters, "All of Fractions" first', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const section = page.locator('[data-testid="topic-chapters"]');
    await expect(section).toBeVisible({ timeout: 30_000 });
    await expect(section.getByRole('heading', { level: 2, name: 'Pick a chapter' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Pick a chapter' })).toBeVisible();

    // "All of Fractions" is the first row and opens the whole topic (no chapter)
    const rows = section.locator('li');
    await expect(rows.first()).toHaveAttribute('data-testid', 'topic-chapter-all');
    await expect(rows.first()).toContainText('All of Fractions');
    const allLink = rows.first().locator('a');
    await expect(allLink).toHaveAttribute('href', /^\/practice\/grade5\?subTopic=fraction/);
    expect(await allLink.getAttribute('href')).not.toContain('chapter=');

    // Five chapters, each link carrying its own &chapter=<id>
    const chapters = section.locator('[data-testid="topic-chapter"]');
    await expect(chapters).toHaveCount(5);
    for (let i = 0; i < 5; i++) {
      const id = (await chapters.nth(i).getAttribute('data-chapter')) ?? '';
      expect(id).toMatch(/^gr5_fractions\./);
      const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      await expect(chapters.nth(i).locator('a')).toHaveAttribute(
        'href',
        new RegExp(`^/practice/grade5\\?subTopic=fraction(&[^&]+)*&chapter=${escaped}$`),
      );
    }
  });

  test('a chapter opens practice on that chapter, named under the header', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    const first = page.locator('[data-testid="topic-chapter"]').first();
    await expect(first).toBeVisible({ timeout: 30_000 });
    const chapterName = ((await first.locator('a').textContent()) ?? '').trim();
    expect(chapterName.length).toBeGreaterThan(0);

    await first.locator('a').click();
    await page.waitForURL(/\/practice\/grade5\?subTopic=fraction&chapter=gr5_fractions\./, { timeout: 60_000 });

    // Past the intro, the session header names the chapter
    const inSession = page.getByRole('button', { name: 'Back to practice' });
    const introButton = page
      .getByRole('button', { name: /Maybe/ })
      .or(page.getByRole('button', { name: 'Start', exact: true }));
    await expect(async () => {
      if (!(await inSession.isVisible())) {
        await introButton.first().click({ timeout: 3_000 }).catch(() => { /* the intro has gone */ });
      }
      await expect(inSession).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 60_000 });
    const label = page.locator('[data-testid="practice-chapter"]');
    await expect(label).toBeVisible();
    expect(chapterName).toContain(((await label.textContent()) ?? '').trim());
  });

  test('Living Maths: the topic says how many questions have an animated explanation, and so does each chapter', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const line = page.locator('[data-testid="topic-group-watch"] [data-testid="topic-living-count"]');
    await expect(line).toBeVisible({ timeout: 30_000 });
    await expect(line).toHaveText(/^[\d,]+ questions? in this topic ha(s|ve) an animated explanation\. When you practise, tap Explain it to me to watch one\.$/);

    // Fractions: every chapter has some, never more than its own questions.
    const chapters = page.locator('[data-testid="topic-chapter"]');
    await expect(chapters.first()).toBeVisible({ timeout: 30_000 });
    const n = await chapters.count();
    let marked = 0;
    for (let i = 0; i < n; i++) {
      const marker = chapters.nth(i).locator('[data-testid="topic-chapter-living"]');
      if ((await marker.count()) === 0) continue;
      marked += 1;
      await expect(marker).toHaveText(/^(\d+|All) with an animated explanation$/);
      const text = (await chapters.nth(i).textContent()) ?? '';
      const questions = Number((/(\d+) questions?/.exec(text) ?? ['', '0'])[1]);
      const moving = /^(\d+)/.exec(((await marker.textContent()) ?? '').trim());
      if (moving) expect(Number(moving[1])).toBeLessThanOrEqual(questions);
    }
    expect(marked).toBeGreaterThan(0);
  });

  test('a Grade 5 topic with fewer than two chapters has no chapter section', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/topic/gr5_triangles', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.locator('[data-testid="topic-practise"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-testid="topic-chapters"]')).toHaveCount(0);
    await expect(page.locator('a[href*="chapter="]')).toHaveCount(0);
    // It still says how many of its questions have an animated explanation.
    await expect(page.locator('[data-testid="topic-living-count"]')).toBeVisible();
  });
});

test.describe('Topic page — no chapters for Grade 4', () => {
  test('a Grade 4 topic page has no chapter section', async ({ authenticatedPage: page }) => {
    await page.goto('/topic/gr4_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.locator('[data-testid="topic-practise"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-testid="topic-chapters"]')).toHaveCount(0);
    await expect(page.locator('a[href*="chapter="]')).toHaveCount(0);
    // Living Maths is Grade 5 only: no count line either.
    await expect(page.locator('[data-testid="topic-living-count"]')).toHaveCount(0);
  });
});
