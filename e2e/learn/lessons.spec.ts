import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';

// Concept lessons: the hub (/learn/lessons, the topics for the child's grade),
// a topic's level map (/learn/lessons/<slug>, five levels, every one open), and
// a level (/learn/lessons/<slug>/<level>): slides ("Continue", "Next Lesson",
// "Start Quiz!"), then a typed-answer quiz, then the result. The lesson content
// is static (data/lessons/*.json) and the page reads it from /api/lessons/<slug>,
// so these tests read the same response to know the quiz answers.

const TOPIC = 'fractions';
const LEVEL_PATH = `/learn/lessons/${TOPIC}/1`;

interface LessonLevelData {
  id: number;
  label: string;
  subtitle: string;
  lessons: { title: string }[];
  quiz: { question: string; answer: string; hint: string }[];
}

async function fetchLevelOne(page: Page): Promise<LessonLevelData> {
  const res = await page.request.get(`/api/lessons/${TOPIC}`);
  expect(res.ok()).toBe(true);
  const data = (await res.json()) as { levels: LessonLevelData[] };
  const level = data.levels.find((l) => l.id === 1);
  expect(level).toBeTruthy();
  return level!;
}

/** The lesson's primary button: "Continue", "Next Lesson" or "Start Quiz!". */
function lessonNext(page: Page) {
  return page
    .getByRole('group', { name: 'Lesson buttons' })
    .getByRole('button', { name: /^(Continue|Next Lesson|Start Quiz!)$/ });
}

function answerInput(page: Page) {
  return page.getByRole('textbox', { name: 'Your answer' });
}

function checkButton(page: Page) {
  return page.getByRole('group', { name: 'Answer buttons' }).getByRole('button', { name: 'Check', exact: true });
}

async function openLevel(page: Page): Promise<void> {
  await page.goto(LEVEL_PATH, { waitUntil: 'domcontentloaded' });
  await expect(lessonNext(page)).toBeVisible({ timeout: 20_000 });
}

/** Read through every slide to the quiz. Fails if the quiz is not reached. */
async function advanceToQuiz(page: Page): Promise<void> {
  await openLevel(page);
  const input = answerInput(page);
  for (let i = 0; i < 120 && !(await input.isVisible()); i++) {
    await lessonNext(page).click();
  }
  await expect(input).toBeVisible({ timeout: 10_000 });
}

/** Answer every question (all with "1", so mostly misses) and reach the result screen. */
async function completeQuiz(page: Page, total: number): Promise<void> {
  await advanceToQuiz(page);
  const goOn = page.getByRole('button', { name: /^(Next question|Finish)$/ });
  for (let q = 0; q < total; q++) {
    await expect(page.getByText(`Q${q + 1} of ${total}`, { exact: true })).toBeVisible({ timeout: 10_000 });
    await answerInput(page).fill('1');
    await checkButton(page).click();
    // A miss waits for "Next question" / "Finish"; a right answer moves on by itself
    await expect(async () => {
      if (await goOn.isVisible()) await goOn.click();
      const moved = q === total - 1
        ? await resultHeading(page).isVisible()
        : await page.getByText(`Q${q + 2} of ${total}`, { exact: true }).isVisible();
      expect(moved).toBe(true);
    }).toPass({ timeout: 30_000 });
  }
  await expect(resultHeading(page)).toBeVisible();
}

function resultHeading(page: Page) {
  return page.getByRole('heading', { level: 2, name: /^(Perfect score!|Great job!|Keep practising!)$/ });
}

/* ────────────────────────────────────────────────────────────────────────────
 * Lessons Hub — /learn/lessons
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Lessons Hub — /learn/lessons', () => {
  /** Topic rows: links to /learn/lessons/<slug>. */
  const topicLinks = (page: Page) => page.locator('a[href^="/learn/lessons/"]');

  async function openHub(page: Page): Promise<void> {
    await page.goto('/learn/lessons', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Concept lessons' })).toBeVisible({ timeout: 30_000 });
    await waitForDataLoad(page);
    await expect(topicLinks(page).first()).toBeVisible({ timeout: 30_000 });
  }

  test('shows heading and Sparky intro', async ({ authenticatedPage: page }) => {
    await openHub(page);
    await expect(page.getByText('Learn new concepts step by step!')).toBeVisible();
  });

  test('renders the topics for the child\'s grade', async ({ authenticatedPage: page }) => {
    await openHub(page);
    // Grade 4 has 14 lesson topics; at least six for any grade the tests use
    expect(await topicLinks(page).count()).toBeGreaterThanOrEqual(6);
    await expect(page.locator('a[href="/learn/lessons/fractions"]')).toContainText('Fractions');
  });

  test('topic cards show name, grade range, and description', async ({ authenticatedPage: page }) => {
    await openHub(page);
    const fractions = page.locator('a[href="/learn/lessons/fractions"]');
    await expect(fractions).toContainText('Fractions');
    await expect(fractions).toContainText(/Grades \d–\d · \S+/);
  });

  test('each topic card shows a progress bar', async ({ authenticatedPage: page }) => {
    await openHub(page);
    const n = await topicLinks(page).count();
    await expect(page.locator('a[href^="/learn/lessons/"] [role="img"][aria-label$="% done"]')).toHaveCount(n);
  });

  test('clicking a topic card navigates to its level map', async ({ authenticatedPage: page }) => {
    await openHub(page);
    await page.locator('a[href="/learn/lessons/fractions"]').click();
    await page.waitForURL(/\/learn\/lessons\/fractions$/, { timeout: 30_000 });
    await expect(page.getByRole('heading', { level: 1, name: 'Fractions' })).toBeVisible({ timeout: 30_000 });
  });

  test('back button links to /learn', async ({ authenticatedPage: page }) => {
    await openHub(page);
    // The Learn tab also links to /learn, so pick out the header's back arrow
    await expect(page.getByRole('link', { name: 'Back', exact: true })).toHaveAttribute('href', '/learn');
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Topic Level Map — /learn/lessons/[topicSlug]
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Topic Level Map — /learn/lessons/fractions', () => {
  const levelLinks = (page: Page) => page.locator('a[href^="/learn/lessons/fractions/"]');

  async function openMap(page: Page): Promise<void> {
    await page.goto('/learn/lessons/fractions', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Fractions' })).toBeVisible({ timeout: 30_000 });
    await expect(levelLinks(page).first()).toBeVisible({ timeout: 30_000 });
  }

  test('shows topic name, description and grade range', async ({ authenticatedPage: page }) => {
    await openMap(page);
    const about = page.getByRole('region', { name: 'About this topic' });
    await expect(about).toContainText('From pizza slices to mixed numbers');
    await expect(about).toContainText('Grades 2–6 · 5 levels');
    await expect(about).toContainText(/\d of 5 levels passed/);
  });

  test('renders 5 level cards', async ({ authenticatedPage: page }) => {
    await openMap(page);
    await expect(levelLinks(page)).toHaveCount(5);
    for (let i = 1; i <= 5; i++) {
      await expect(page.getByText(`Level ${i}`, { exact: true })).toBeVisible();
    }
  });

  test('level cards show label and subtitle', async ({ authenticatedPage: page }) => {
    await openMap(page);
    const first = page.locator('a[href="/learn/lessons/fractions/1"]');
    await expect(first).toContainText('Fair Shares');
    await expect(first).toContainText('What is a fraction?');
  });

  test('level cards have progress bars', async ({ authenticatedPage: page }) => {
    await openMap(page);
    await expect(page.locator('a[href^="/learn/lessons/fractions/"] [role="img"][aria-label$="% done"]')).toHaveCount(5);
  });

  test('clicking a level navigates to lesson session', async ({ authenticatedPage: page }) => {
    await openMap(page);
    await page.locator('a[href="/learn/lessons/fractions/1"]').click();
    await page.waitForURL(/\/learn\/lessons\/fractions\/1$/, { timeout: 30_000 });
    await expect(lessonNext(page)).toBeVisible({ timeout: 20_000 });
  });

  test('back button links to /learn/lessons', async ({ authenticatedPage: page }) => {
    await openMap(page);
    await expect(page.getByRole('link', { name: 'Back', exact: true })).toHaveAttribute('href', '/learn/lessons');
  });
});

test.describe('Topic Level Map — error handling', () => {
  test('invalid topic slug shows not-found state', async ({ authenticatedPage: page }) => {
    await page.goto('/learn/lessons/invalid-slug-xyz', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Topic not found' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('link', { name: 'Back to Lessons' })).toHaveAttribute('href', '/learn/lessons');
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Lesson Session — slides
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Lesson Session — slide viewer', () => {
  test('shows level name and "Learning" phase label', async ({ authenticatedPage: page }) => {
    await openLevel(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Fair Shares' })).toBeVisible();
    await expect(page.getByText('Learning', { exact: true })).toBeVisible();
  });

  test('shows the first slide with Continue and no Back', async ({ authenticatedPage: page }) => {
    await openLevel(page);
    const buttons = page.getByRole('group', { name: 'Lesson buttons' });
    await expect(buttons.getByRole('button', { name: 'Continue' })).toBeVisible();
    await expect(buttons.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);
  });

  test('clicking Continue advances the slides, and Back goes back', async ({ authenticatedPage: page }) => {
    await openLevel(page);
    const buttons = page.getByRole('group', { name: 'Lesson buttons' });
    await lessonNext(page).click();
    // Off the first slide, Back appears
    const back = buttons.getByRole('button', { name: 'Back', exact: true });
    await expect(back).toBeVisible();
    await back.click();
    await expect(back).toHaveCount(0);
  });

  test('progress bar is visible during slides', async ({ authenticatedPage: page }) => {
    await openLevel(page);
    await expect(page.getByRole('progressbar', { name: 'Lesson progress' })).toBeVisible();
  });

  test('shows which lesson of the level is being read', async ({ authenticatedPage: page }) => {
    const level = await fetchLevelOne(page);
    await openLevel(page);
    // The current lesson's title sits straight under the progress bar
    const title = page.getByRole('progressbar', { name: 'Lesson progress' }).locator('xpath=following-sibling::p[1]');
    await expect(title).toHaveText(level.lessons[0].title);
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Lesson Session — Quiz phase
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Lesson Session — quiz phase', () => {
  test('reaching quiz shows the input and the question counter', async ({ authenticatedPage: page }) => {
    const level = await fetchLevelOne(page);
    await advanceToQuiz(page);

    await expect(page.getByText('Quiz', { exact: true })).toBeVisible();
    await expect(answerInput(page)).toBeVisible();
    await expect(page.getByText(`Q1 of ${level.quiz.length}`, { exact: true })).toBeVisible();
  });

  test('a blank answer keeps Check disabled', async ({ authenticatedPage: page }) => {
    await advanceToQuiz(page);
    await expect(answerInput(page)).toHaveValue('');
    await expect(checkButton(page)).toBeDisabled();
  });

  test('typing an answer enables Check', async ({ authenticatedPage: page }) => {
    await advanceToQuiz(page);
    await answerInput(page).fill('42');
    await expect(checkButton(page)).toBeEnabled();
  });

  test('a right answer says "Great job!" and moves on by itself', async ({ authenticatedPage: page }) => {
    const level = await fetchLevelOne(page);
    await advanceToQuiz(page);
    await answerInput(page).fill(level.quiz[0].answer);
    await checkButton(page).click();

    await expect(page.getByText('Great job!', { exact: true })).toBeVisible();
    await expect(page.getByText(`1/${level.quiz.length}`, { exact: true })).toBeVisible();
    await expect(page.getByText(`Q2 of ${level.quiz.length}`, { exact: true })).toBeVisible({ timeout: 10_000 });
  });

  test('a miss shows the answer kindly and waits for "Next question"', async ({ authenticatedPage: page }) => {
    const level = await fetchLevelOne(page);
    await advanceToQuiz(page);
    await answerInput(page).fill('not the answer');
    await checkButton(page).click();

    await expect(page.getByText(`The answer is ${level.quiz[0].answer}`, { exact: true })).toBeVisible();
    await expect(page.getByText(/wrong|incorrect/i)).toHaveCount(0);
    const next = page.getByRole('button', { name: 'Next question' });
    await expect(next).toBeVisible();
    // It does not move on by itself
    await page.waitForTimeout(2_000);
    await expect(page.getByText(`Q1 of ${level.quiz.length}`, { exact: true })).toBeVisible();
    await next.click();
    await expect(page.getByText(`Q2 of ${level.quiz.length}`, { exact: true })).toBeVisible();
  });

  test('after a miss, "See it again" shows the lesson and comes back to the same question', async ({ authenticatedPage: page }) => {
    const level = await fetchLevelOne(page);
    await advanceToQuiz(page);
    await answerInput(page).fill('not the answer');
    await checkButton(page).click();

    await page.getByRole('button', { name: 'See it again' }).click();
    await expect(page.getByText(/^See it again: /)).toBeVisible();
    await page.getByRole('button', { name: 'Back to the question' }).click();
    // The same question, the answer still shown, the score unchanged
    await expect(page.getByText(`Q1 of ${level.quiz.length}`, { exact: true })).toBeVisible();
    await expect(page.getByText(`The answer is ${level.quiz[0].answer}`, { exact: true })).toBeVisible();
    await expect(page.getByText(`0/${level.quiz.length}`, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next question' })).toBeVisible();
  });

  test('"Need a hint?" reveals the hint', async ({ authenticatedPage: page }) => {
    const level = await fetchLevelOne(page);
    await advanceToQuiz(page);
    const hintBtn = page.getByRole('button', { name: 'Need a hint?' });
    await expect(hintBtn).toHaveAttribute('aria-expanded', 'false');
    await hintBtn.click();

    const hint = page.getByRole('note').filter({ hasText: level.quiz[0].hint });
    await expect(hint).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hide hint' })).toHaveAttribute('aria-expanded', 'true');
  });

  test('score tracker visible during quiz', async ({ authenticatedPage: page }) => {
    const level = await fetchLevelOne(page);
    await advanceToQuiz(page);
    // The star is a drawn icon now; the score is "0/8" beside it
    await expect(page.getByText(`0/${level.quiz.length}`, { exact: true })).toBeVisible();
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Lesson Session — Complete phase
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Lesson Session — completion screen', () => {
  test('completing the quiz shows the score and the result', async ({ authenticatedPage: page }) => {
    test.setTimeout(180_000);
    const level = await fetchLevelOne(page);
    await completeQuiz(page, level.quiz.length);

    await expect(page.getByText(new RegExp(`^\\d+/${level.quiz.length} \\(\\d+%\\)$`))).toBeVisible();
    // The phase label goes once the quiz is over
    await expect(page.getByText('Quiz', { exact: true })).toHaveCount(0);
  });

  test('shows the XP breakdown when the save earned XP', async ({ authenticatedPage: page }) => {
    test.setTimeout(180_000);
    const level = await fetchLevelOne(page);
    const saved = page.waitForResponse(
      (r) => r.url().endsWith('/api/lessons/progress') && r.request().method() === 'POST',
      { timeout: 170_000 },
    );
    await completeQuiz(page, level.quiz.length);

    const res = await saved;
    expect(res.ok()).toBe(true);
    const body = (await res.json()) as { xp?: { total: number } };
    const earned = page.getByText(/^\+\d+ XP earned!$/);
    // A level pays once (the first time it is finished): later runs earn nothing and show no card
    if ((body.xp?.total ?? 0) > 0) {
      await expect(earned).toHaveText(`+${body.xp!.total} XP earned!`);
    } else {
      await expect(earned).toHaveCount(0);
    }
    await expect(page.getByRole('button', { name: 'Review lessons' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back to levels' })).toBeVisible();
  });

  test('"Review lessons" goes back to the slides', async ({ authenticatedPage: page }) => {
    test.setTimeout(180_000);
    const level = await fetchLevelOne(page);
    await completeQuiz(page, level.quiz.length);

    await page.getByRole('button', { name: 'Review lessons' }).click();
    await expect(page.getByText('Learning', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(lessonNext(page)).toBeVisible();
  });

  test('"Back to levels" goes to the topic\'s level map', async ({ authenticatedPage: page }) => {
    test.setTimeout(180_000);
    const level = await fetchLevelOne(page);
    await completeQuiz(page, level.quiz.length);

    await page.getByRole('button', { name: 'Back to levels' }).click();
    await page.waitForURL(/\/learn\/lessons\/fractions$/, { timeout: 30_000 });
    await expect(page.getByRole('heading', { level: 1, name: 'Fractions' })).toBeVisible({ timeout: 30_000 });
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Error handling & edge cases
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Lesson Session — error handling', () => {
  test('invalid level ID shows not-found state', async ({ authenticatedPage: page }) => {
    await page.goto('/learn/lessons/fractions/99', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Level not found' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('link', { name: 'Back to Lessons' })).toHaveAttribute('href', '/learn/lessons');
  });

  test('invalid slug + level shows not-found state', async ({ authenticatedPage: page }) => {
    await page.goto('/learn/lessons/nonexistent-topic/1', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Level not found' })).toBeVisible({ timeout: 30_000 });
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * No JS errors
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Lessons — no JS errors', () => {
  test('lessons hub loads without JS errors', async ({ authenticatedPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/learn/lessons', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('a[href^="/learn/lessons/"]').first()).toBeVisible({ timeout: 30_000 });

    expect(errors).toHaveLength(0);
  });

  test('topic page loads without JS errors', async ({ authenticatedPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/learn/lessons/fractions', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('a[href^="/learn/lessons/fractions/"]').first()).toBeVisible({ timeout: 30_000 });

    expect(errors).toHaveLength(0);
  });

  test('lesson session loads without JS errors', async ({ authenticatedPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await openLevel(page);

    expect(errors).toHaveLength(0);
  });
});
