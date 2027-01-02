import type { Locator, Page, Request } from '@playwright/test';
import { test, expect } from '../fixtures/auth';
import { waitForDataLoad, tapUntilVisible } from '../helpers/wait';

// ─── Practise hub ───────────────────────────────────────────────────────────
// Three clear choices (Smart Practice, By topic, Tests), then one quieter
// group, "More" (Daily challenge, Flashcards, Skill drills, Exam tips).

test.describe('Practise hub — /practice', () => {
  test('shows the heading and the three main choices, in order', async ({ authenticatedPage: page }) => {
    await page.goto('/practice', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { name: 'Practise', exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Pick how you want to practise')).toBeVisible();

    const choices = page.locator('[data-testid="practice-choices"] a');
    await expect(choices).toHaveCount(3);
    await expect(choices.nth(0)).toContainText('Smart Practice');
    await expect(choices.nth(1)).toContainText('By topic');
    await expect(choices.nth(2)).toContainText('Tests');

    // Smart Practice opens the topic picked for the child, or the topic list.
    await expect(choices.nth(0)).toHaveAttribute('href', /^\/(practice\/.+|chapters$)/);
    await expect(choices.nth(1)).toHaveAttribute('href', '/chapters');
    await expect(choices.nth(2)).toHaveAttribute('href', '/test');
  });

  test('"More" holds Daily challenge, Flashcards, Skill drills and Exam tips', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/practice', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { name: 'More', exact: true })).toBeVisible({ timeout: 15_000 });

    const more = page.locator('[data-testid="practice-more"] a');
    await expect(more).toHaveCount(4);
    const expected = [
      { title: 'Daily challenge', href: '/practice/daily' },
      { title: 'Flashcards', href: '/flashcards' },
      { title: 'Skill drills', href: '/practice/skill-drill' },
      { title: 'Exam tips', href: '/practice/exam-tips' },
    ];
    for (let i = 0; i < expected.length; i++) {
      await expect(more.nth(i)).toContainText(expected[i].title);
      await expect(more.nth(i)).toHaveAttribute('href', expected[i].href);
    }
  });

  test('"By topic" opens the topic picker', async ({ authenticatedPage: page }) => {
    await page.goto('/practice', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await page.locator('[data-testid="practice-choices"] a[href="/chapters"]').first().click();
    await page.waitForURL(/\/chapters$/, { timeout: 15_000 });
    await expect(
      page.getByRole('heading', { level: 1, name: 'Pick a topic to practise' }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('the removed screens are not linked from the hub', async ({ authenticatedPage: page }) => {
    await page.goto('/practice', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.locator('[data-testid="practice-choices"]')).toBeVisible({ timeout: 15_000 });
    for (const gone of ['/solve', '/practice/tests', '/practice/papers']) {
      await expect(page.locator(`a[href="${gone}"]`)).toHaveCount(0);
    }
  });
});

// ─── A practice session — /practice/[topicId] ───────────────────────────────
// No hearts. A first miss hides the answer and offers one more go ("Try again")
// or "Show me". After a right answer the child presses "Next" (nothing moves on
// by itself). One session-end screen.
//
// The practice screen marks each answer in the browser, so the question the
// server sends carries its answer key; these tests read it from that response
// to choose a right or a not-yet-right option on purpose.

const SESSION_PATH = '/practice/ch01-05';
const LETTERS = ['A', 'B', 'C', 'D'] as const;
type Letter = (typeof LETTERS)[number];

interface ServedQuestion {
  id: string;
  questionText: string;
  correctAnswer: Letter;
  interactionType?: string | null;
}

/** Collects every question the server sends this page, in the order they arrive. */
function watchQuestions(page: Page): ServedQuestion[] {
  const served: ServedQuestion[] = [];
  page.on('response', (res) => {
    if (!/\/api\/questions\/next\?/.test(res.url()) || !res.ok()) return;
    res
      .json()
      .then((q: ServedQuestion) => { if (q && typeof q.id === 'string') served.push(q); })
      .catch(() => { /* the page moved on before the body was read */ });
  });
  return served;
}

/**
 * The served question that is on screen now, found by its text. (In development
 * React runs the page's first effect twice, so the first question fetched is not
 * always the one shown; the screen also fetches the next question ahead.)
 */
async function shownQuestion(page: Page, served: ServedQuestion[]): Promise<ServedQuestion> {
  let found: ServedQuestion | undefined;
  await expect(async () => {
    found = undefined;
    for (const q of served.slice().reverse()) {
      const words = q.questionText.trim().slice(0, 40);
      if (words && (await page.getByText(words, { exact: false }).first().isVisible())) { found = q; break; }
    }
    expect(found, 'a served question is on screen').toBeTruthy();
  }).toPass({ timeout: 30_000 });
  return found!;
}

/** An answer card, by the letter on its badge. */
function option(page: Page, letter: Letter): Locator {
  return page
    .locator('button')
    .filter({ has: page.locator('span', { hasText: new RegExp(`^${letter}$`) }) })
    .first();
}

function otherThan(letter: Letter): Letter {
  return LETTERS.find((l) => l !== letter) as Letter;
}

/** Open a session and get past its intro screen, to the first question. */
async function openSession(page: Page): Promise<void> {
  // The screen boots with three requests. In development React runs that first
  // effect twice, and the second boot to finish puts the intro back, so the
  // intro is only tapped once no boot request is still on its way.
  const boot = /\/api\/(usage\/check|topics|questions\/next)(\?|$)/;
  let inFlight = 0;
  const started = (r: Request): void => { if (boot.test(r.url())) inFlight++; };
  const ended = (r: Request): void => { if (boot.test(r.url())) inFlight--; };
  page.on('request', started);
  page.on('requestfinished', ended);
  page.on('requestfailed', ended);

  await page.goto(SESSION_PATH, { waitUntil: 'domcontentloaded' });

  const inSession = page.getByRole('button', { name: 'Back to practice' });
  // The intro either asks "Could you solve these right now?" or shows "Start".
  const introButton = page
    .getByRole('button', { name: /Maybe/ })
    .or(page.getByRole('button', { name: 'Start', exact: true }));

  await expect(introButton.or(inSession).first()).toBeVisible({ timeout: 45_000 });
  await expect.poll(() => inFlight, { timeout: 30_000 }).toBe(0);
  page.off('request', started);
  page.off('requestfinished', ended);
  page.off('requestfailed', ended);

  await expect(async () => {
    if (!(await inSession.isVisible())) {
      // "Maybe" changes nothing about which questions come next.
      await introButton.first().click({ timeout: 3_000 }).catch(() => { /* the intro has gone */ });
    }
    await expect(inSession).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 45_000 });
}

const nextButton = (page: Page): Locator => page.getByRole('button', { name: /^Next/ });
const showMeButton = (page: Page): Locator => page.getByRole('button', { name: 'Show me' });
const TRY_AGAIN = 'Try again: tap a different answer.';

test.describe('Practice session — the screen', () => {
  test('opens with a question, a back arrow and no tab bar', async ({ authenticatedPage: page }) => {
    await openSession(page);

    // A session has its own back arrow and, on a phone, no bottom tab bar. This
    // file runs in the phone project; from 700 wide the rail stays during a
    // session by design (covered in e2e/navigation/shell-layouts.spec.ts).
    expect(page.viewportSize()!.width).toBeLessThan(700);
    await expect(page.locator('nav[aria-label="Main"]')).toBeHidden();
    // The session's progress, or the topic's ladder, is always on screen.
    await expect(
      page.getByRole('progressbar', { name: 'Session progress' })
        .or(page.locator('[aria-label^="Your steps in "]'))
        .first(),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('there are no hearts', async ({ authenticatedPage: page }) => {
    await openSession(page);

    await expect(page.getByText(/❤|♥|💔/)).toHaveCount(0);
    await expect(page.getByText(/\bhearts?\b/i)).toHaveCount(0);
  });

  test('the top bar has the level control and Ask Sparky, and fits the phone', async ({ authenticatedPage: page }) => {
    await openSession(page);

    expect(page.viewportSize()!.width).toBeLessThan(700);
    const bar = page.locator('header').filter({ has: page.getByRole('button', { name: 'Back to practice' }) });
    await expect(bar.getByTestId('practice-level-pick')).toBeVisible();
    // Icon only on a phone; its label is its spoken name. It opens the chat.
    const ask = bar.getByRole('button', { name: 'Ask Sparky' });
    await expect(ask).toBeVisible();
    const overflow = await page.evaluate(() => {
      const el = document.scrollingElement ?? document.documentElement;
      return el.scrollWidth - el.clientWidth;
    });
    expect(overflow, `the session scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
    await tapUntilVisible(ask, page.getByRole('dialog', { name: 'Sparky chat' }), 60_000);
  });

  test('the back arrow returns to the Practise hub', async ({ authenticatedPage: page }) => {
    await openSession(page);

    await page.getByRole('button', { name: 'Back to practice' }).click();
    await page.waitForURL(/\/practice$/, { timeout: 15_000 });
  });

  test('speed mode URL loads', async ({ authenticatedPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto(`${SESSION_PATH}?mode=speed`, { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.locator('body')).not.toBeEmpty();
    expect(errors).toHaveLength(0);
  });
});

test.describe('Practice session — answering', () => {
  test('a first miss hides the answer and offers "Try again" or "Show me"', async ({
    authenticatedPage: page,
  }) => {
    const served = watchQuestions(page);
    await openSession(page);
    const first = await shownQuestion(page, served);
    test.skip(!!first.interactionType, 'The first question is a tap or drag question: it has no second go');

    await option(page, otherThan(first.correctAnswer)).click();

    // A kind line, one more go, and a way to be shown instead.
    const nudge = page.getByRole('status').filter({ hasText: TRY_AGAIN });
    await expect(nudge).toBeVisible({ timeout: 10_000 });
    await expect(nudge).toContainText(/not quite/i);
    await expect(nudge).not.toContainText(/wrong|incorrect|failed|error/i);
    await expect(showMeButton(page)).toBeVisible();

    // The answer is not given away, and nothing moves on.
    await expect(page.getByText(/The answer is [A-D]/)).toHaveCount(0);
    await expect(nextButton(page)).toHaveCount(0);
    // The options stay open for the second go.
    await expect(option(page, first.correctAnswer)).toBeEnabled();
  });

  test('"Show me" shows the answer and then "Next"', async ({ authenticatedPage: page }) => {
    const served = watchQuestions(page);
    await openSession(page);
    const first = await shownQuestion(page, served);
    test.skip(!!first.interactionType, 'The first question is a tap or drag question: it has no second go');

    await option(page, otherThan(first.correctAnswer)).click();
    await expect(showMeButton(page)).toBeVisible({ timeout: 10_000 });
    await showMeButton(page).click();

    await expect(page.getByText(`The answer is ${first.correctAnswer}`)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(TRY_AGAIN)).toHaveCount(0);
    await expect(nextButton(page)).toBeVisible();
    await expect(page.getByRole('button', { name: /More help/ })).toBeVisible();
  });

  test('a right second go is cheered, and the answer is then shown', async ({ authenticatedPage: page }) => {
    const served = watchQuestions(page);
    await openSession(page);
    const first = await shownQuestion(page, served);
    test.skip(!!first.interactionType, 'The first question is a tap or drag question: it has no second go');

    await option(page, otherThan(first.correctAnswer)).click();
    await expect(page.getByText(TRY_AGAIN)).toBeVisible({ timeout: 10_000 });
    await option(page, first.correctAnswer).click();

    await expect(page.getByText(/You got it this time!/).first()).toBeVisible({ timeout: 10_000 });
    await expect(nextButton(page)).toBeVisible();
  });

  test('after a right answer there is a "Next" button and nothing moves on by itself', async ({
    authenticatedPage: page,
  }) => {
    const served = watchQuestions(page);
    await openSession(page);
    const first = await shownQuestion(page, served);
    test.skip(!!first.interactionType, 'The first question is a tap or drag question');

    await option(page, first.correctAnswer).click();

    const next = nextButton(page);
    await expect(next).toBeVisible({ timeout: 10_000 });
    // A right first answer never gets the "one more go" nudge.
    await expect(page.getByText(TRY_AGAIN)).toHaveCount(0);
    await expect(showMeButton(page)).toHaveCount(0);

    // No auto-advance: the result stays until the child presses "Next".
    await page.waitForTimeout(4_000);
    await expect(next).toBeVisible();

    await next.click();
    // The result panel goes away with the old question.
    await expect(next).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByRole('button', { name: /More help/ })).toHaveCount(0);
  });
});

test.describe('Practice session — the end', () => {
  test('a finished lesson ends on one screen: "Lesson complete!"', async ({ authenticatedPage: page }) => {
    test.setTimeout(240_000);
    const served = watchQuestions(page);
    await openSession(page);

    const complete = page.getByRole('heading', { level: 1, name: 'Lesson complete!' });
    const reviewStart = page.getByRole('button', { name: /^Start/ });
    const anyOption = option(page, 'A').or(option(page, 'B'));

    // Ten questions, then (only if any were missed) a short second look at those.
    for (let step = 0; step < 30; step++) {
      await expect(complete.or(reviewStart).or(anyOption).first()).toBeVisible({ timeout: 30_000 });
      if (await complete.isVisible()) break;
      if (await reviewStart.isVisible()) { await reviewStart.click(); continue; }

      // Answer the question on screen with its key (found by its text).
      const known = await shownQuestion(page, served);
      test.skip(!!known.interactionType, 'A tap or drag question came up: this walk-through answers by letter');
      await option(page, known.correctAnswer).click();

      // Right: "Next". A miss: one more go is offered first, so ask to be shown.
      await expect(nextButton(page).or(showMeButton(page)).first()).toBeVisible({ timeout: 15_000 });
      if (await showMeButton(page).isVisible()) await showMeButton(page).click();
      await nextButton(page).click();
    }

    await expect(complete).toBeVisible({ timeout: 30_000 });

    // The score, then what to do next.
    const score = page.getByLabel('How this lesson went');
    await expect(score).toContainText(/\d+\/\d+/);
    await expect(score).toContainText('right first time');
    await expect(score).toContainText('XP earned');

    await expect(page.getByRole('button', { name: 'Practise again' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/home');
    await expect(page.getByRole('button', { name: /share with parents/i })).toBeVisible();

    // No hearts, and no second "celebration" screen stacked on this one.
    await expect(page.getByText(/❤|♥|💔/)).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  });
});
