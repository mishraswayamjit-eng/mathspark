import type { Locator, Page, Request } from '@playwright/test';
import { test, expect } from '../fixtures/auth';
import { TEST_STUDENTS } from '../fixtures/test-students';
import { UNKIND_WORDS, canSignIn, expectNoSidewaysScroll, htmlLook, isChooserOn, useAdventure, watchConsole } from './lookHelpers';

// Adventure quests (design/adventure/ADVENTURE-2-PLAN.md; src/lib/look/dress.ts): a child
// who chose Adventure practises on the quest dress. One question answered right, one not:
// the quest parts show (trail, satchel, gold stone, Sparky's lantern) and grading and XP
// are exactly the server's (the satchel shows the XP /api/attempts credited; a miss
// credits none, and its second go is never sent).
//
// Runs in the e2e-adventure job (LOOK_CHOOSER and ADVENTURE_QUESTS unset: both on). Skips
// when LOOK_CHOOSER is off and when this machine cannot sign a child in. Writes: two
// practice answers.

test.use({ studentProfile: TEST_STUDENTS.student_test_gr5 });

const SESSION_PATH = '/practice/ch01-05';
const LETTERS = ['A', 'B', 'C', 'D'] as const;
type Letter = (typeof LETTERS)[number];

interface ServedQuestion {
  id: string;
  questionText: string;
  correctAnswer: Letter;
  interactionType?: string | null;
}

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

/** Every /api/attempts POST the page makes, with the XP the server credited for it. */
function watchAttempts(page: Page): Array<{ isCorrect: boolean; xpAwarded: number }> {
  const seen: Array<{ isCorrect: boolean; xpAwarded: number }> = [];
  page.on('response', (res) => {
    if (!/\/api\/attempts(\?|$)/.test(res.url()) || res.request().method() !== 'POST' || !res.ok()) return;
    let sent: { isCorrect?: boolean } = {};
    try { sent = JSON.parse(res.request().postData() || '{}'); } catch { /* not JSON */ }
    res
      .json()
      .then((data: { xpAwarded?: number }) => seen.push({ isCorrect: sent.isCorrect === true, xpAwarded: Number(data?.xpAwarded) || 0 }))
      .catch(() => { /* the page moved on */ });
  });
  return seen;
}

async function shownQuestion(page: Page, served: ServedQuestion[], notId?: string): Promise<ServedQuestion> {
  let found: ServedQuestion | undefined;
  await expect(async () => {
    found = undefined;
    for (const q of served.slice().reverse()) {
      if (q.id === notId) continue;
      const words = q.questionText.trim().slice(0, 40);
      if (words && (await page.getByText(words, { exact: false }).first().isVisible())) { found = q; break; }
    }
    expect(found, 'a served question is on screen').toBeTruthy();
  }).toPass({ timeout: 30_000 });
  return found!;
}

function option(page: Page, letter: Letter): Locator {
  return page
    .locator('[data-quest-stones] button')
    .filter({ has: page.locator('span', { hasText: new RegExp(`^${letter}$`) }) })
    .first();
}

async function openSession(page: Page): Promise<void> {
  const boot = /\/api\/(usage\/check|topics|questions\/next)(\?|$)/;
  let inFlight = 0;
  const started = (r: Request): void => { if (boot.test(r.url())) inFlight++; };
  const ended = (r: Request): void => { if (boot.test(r.url())) inFlight--; };
  page.on('request', started);
  page.on('requestfinished', ended);
  page.on('requestfailed', ended);

  await page.goto(SESSION_PATH, { waitUntil: 'domcontentloaded' });
  const inSession = page.getByRole('button', { name: 'Back to practice' });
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
      await introButton.first().click({ timeout: 3_000 }).catch(() => { /* the intro has gone */ });
    }
    await expect(inSession).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 45_000 });
}

test.describe('Adventure quests — practice as a quest', () => {
  test.beforeEach(async ({ request }) => {
    test.skip(!canSignIn(), 'No sign-in on this machine (needs NEXTAUTH_SECRET or E2E_LOCAL_SIGNUP)');
    test.skip(!(await isChooserOn(request)), 'LOOK_CHOOSER is off: there is no Adventure look');
  });

  test('one right, one not: the quest parts show, grading and XP are the server\'s', async ({ authenticatedPage: page, baseURL }) => {
    await useAdventure(page.context(), baseURL);
    test.setTimeout(150_000);
    const errors = watchConsole(page);
    const served = watchQuestions(page);
    const attempts = watchAttempts(page);
    await openSession(page);
    expect(await htmlLook(page)).toBe('world');

    // The quest top: the trail (a picture) and the same facts in words, the satchel at 0.
    test.skip((await page.locator('[data-quest-top]').count()) === 0, 'ADVENTURE_QUESTS is off: Adventure is colours only');
    await expect(page.locator('[data-quest-top]')).toBeVisible();
    await expect(page.locator('[data-quest-trail]')).toBeAttached();
    await expect(page.locator('[data-quest-summary]')).toHaveText(/^Question 1 of \d+, 0 right so far\.$/);
    const satchel = page.locator('[data-quest-xp]');
    await expect(satchel).toHaveText('0 XP');

    // 1. A right answer: the stone turns gold, the line says so, the satchel shows the credited XP.
    const first = await shownQuestion(page, served);
    test.skip(!!first.interactionType, 'The first question is a tap or drag question (no answer stones)');
    await option(page, first.correctAnswer).click();
    await expect(page.locator('[data-quest-stones] [data-stone-state="gold"]')).toHaveCount(1, { timeout: 10_000 });
    await expect(page.locator('[data-quest-line="right"]')).toBeVisible();
    await expect.poll(() => attempts.length, { timeout: 15_000 }).toBe(1);
    expect(attempts[0].isCorrect).toBe(true);
    const credited = attempts[0].xpAwarded;
    await expect(satchel).toHaveText(`${credited} XP`, { timeout: 10_000 });

    // 2. On to the next stone, and a pick that is not right: Sparky's lantern, nothing lost.
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    const second = await shownQuestion(page, served, first.id);
    test.skip(!!second.interactionType, 'The second question is a tap or drag question (no second go)');
    await expect(page.locator('[data-quest-summary]')).toHaveText(/^Question 2 of \d+, 1 right so far\.$/, { timeout: 10_000 });
    const miss = LETTERS.find((l) => l !== second.correctAnswer) as Letter;
    await option(page, miss).click();
    const lantern = page.locator('[data-quest-lantern]');
    await expect(lantern).toBeVisible({ timeout: 10_000 });
    await expect(lantern).toHaveAttribute('role', 'status');
    await expect(lantern).toContainText('Try again: tap a different answer.');
    await expect(lantern).toContainText(/not quite/i);
    await expect(option(page, miss)).toBeDisabled();
    await expect.poll(() => attempts.length, { timeout: 15_000 }).toBe(2);
    expect(attempts[1].isCorrect).toBe(false);
    expect(attempts[1].xpAwarded).toBe(0);
    await expect(satchel).toHaveText(`${credited} XP`);

    // The second go is for learning only: it is never sent to the server.
    await option(page, second.correctAnswer).click();
    await expect(page.locator('[data-quest-line="second-go"]')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1_500);
    expect(attempts.length).toBe(2);
    await expect(satchel).toHaveText(`${credited} XP`);

    const shown = await page.locator('main').innerText();
    expect(shown.match(UNKIND_WORDS)?.[0] ?? null).toBeNull();
    await expectNoSidewaysScroll(page);
    expect(errors, 'console errors').toEqual([]);
  });
});
