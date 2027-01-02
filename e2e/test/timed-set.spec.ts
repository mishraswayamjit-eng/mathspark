import { test, expect } from '../fixtures/auth';
import type { Page } from '@playwright/test';
import { waitForDataLoad } from '../helpers/wait';
import { answerAndSubmitTest } from '../helpers/api';
import { TEST_STUDENTS } from '../fixtures/test-students';

// Timed sets (src/lib/timedSet.ts): on a Grade 5 topic page, beside Practise, "Timed set"
// starts ten exam-style questions of that topic against the clock (a kind of mock test,
// type `timed`). The running set is calm (no hints, no Sparky); the review at the end
// is titled with the topic and opens on every question.
//
// Starting a test is limited to 5 per child per 10 minutes, so this file starts one
// timed set and plays it through; the refusals (as another child) create nothing.

const BASE = 'http://localhost:3000';

async function token(page: Page): Promise<string> {
  const cookies = await page.context().cookies();
  const t = cookies.find((c) => c.name === 'mathspark_student_token')?.value;
  if (!t) throw new Error('No auth cookie found');
  return t;
}

async function startBody(page: Page, data: Record<string, unknown>) {
  const res = await page.request.post(`${BASE}/api/mock-tests`, {
    headers: { Cookie: `mathspark_student_token=${await token(page)}` },
    data,
  });
  return { status: res.status(), body: (await res.json().catch(() => null)) as { error?: string } | null };
}

test.describe('Timed set — Grade 5', () => {
  test.use({ studentProfile: TEST_STUDENTS.student_test_gr5 });

  test('a topic page offers a timed set beside Practise', async ({ authenticatedPage: page }) => {
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const entry = page.locator('[data-testid="topic-timed-set"]');
    await expect(entry).toBeVisible({ timeout: 30_000 });
    await expect(entry.getByRole('heading', { level: 2, name: 'Timed set' })).toBeVisible();
    await expect(entry.locator('[data-testid="topic-timed-set-line"]')).toContainText(
      /10 exam-style questions, Medium and Hard, in 15 minutes/,
    );
    await expect(entry.getByRole('button', { name: 'Start timed set' })).toBeVisible();
    await expect(entry).not.toContainText(/past paper/i);

    // After the level picker, before the chapter list
    const order = await page.evaluate(() => {
      const at = (id: string) => document.querySelector(`[data-testid="${id}"]`);
      const level = at('topic-level');
      const timed = at('topic-timed-set');
      const chapters = at('topic-chapters');
      if (!level || !timed) return null;
      const before = (x: Element, y: Element) => !!(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING);
      return before(level, timed) && (!chapters || before(timed, chapters));
    });
    expect(order).toBe(true);
  });

  test('an extra-practice topic has no timed set', async ({ authenticatedPage: page }) => {
    await page.goto('/topic/gr5_mixed', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);
    await expect(page.locator('[data-testid="topic-group-do"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-testid="topic-timed-set"]')).toHaveCount(0);
  });

  test('start a timed set, sit it calmly, then review it', async ({ authenticatedPage: page }) => {
    test.setTimeout(180_000);
    await page.goto('/topic/gr5_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const entry = page.locator('[data-testid="topic-timed-set"]');
    await expect(entry).toBeVisible({ timeout: 30_000 });
    await entry.getByRole('button', { name: 'Start timed set' }).click();

    // Another test already open for this child: end it and start the set.
    const swap = entry.getByRole('button', { name: 'End it and start this set' });
    await swap
      .waitFor({ state: 'visible', timeout: 5_000 })
      .then(() => swap.click())
      .catch(() => { /* nothing was open: the set is starting */ });

    await page.waitForURL(/\/test\/[^/]+$/, { timeout: 90_000 });
    const testId = new URL(page.url()).pathname.split('/').pop() as string;

    // The running set: its name, the clock, ten questions, and no Sparky
    await expect(page.getByRole('button', { name: 'Exit test' })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('heading', { name: 'Timed set' }).first()).toBeVisible();
    await expect(page.getByRole('timer')).toHaveText(/1[45]:\d{2}/);
    await expect(page.getByRole('button', { name: /^Q1\/10/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ask Sparky' })).toHaveCount(0);

    // Answer and submit the way the test page does, then open the review
    await answerAndSubmitTest(page, testId);
    await page.goto(`/test/${testId}/results`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('region', { name: 'Your score' })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Timed set · Fractions')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Your score' })).toContainText(/\d+\/10/);

    // The review opens on every question; one opens to show the answers
    await expect(page.getByRole('heading', { name: 'All questions' })).toBeVisible();
    const q1 = page.getByRole('button', { name: /^Q1\b/ });
    await q1.click();
    await expect(q1).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText(/(Your answer|Right answer)/).first()).toBeVisible();

    // The ways on lead back to the topic
    await expect(page.getByRole('link', { name: 'Back to the topic' }).first()).toHaveAttribute('href', '/topic/gr5_fractions');
  });
});

test.describe('Timed set — another grade', () => {
  test('a Grade 4 child is not offered a timed set and cannot start a Grade 5 one', async ({ authenticatedPage: page }) => {
    await page.goto('/topic/gr4_fractions', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);
    await expect(page.locator('[data-testid="topic-group-do"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-testid="topic-timed-set"]')).toHaveCount(0);

    const { status, body } = await startBody(page, { type: 'timed', topic: 'gr5_fractions' });
    expect(status).toBe(400);
    expect(body?.error).toBe('Timed sets are for the topics of your own grade.');
  });
});

// Each start, refused or not, counts towards the child's 5 starts per 10 minutes, so the
// refusals run as another child and leave the Grade 5 child's allowance for the real set.
// Every one of them is refused before the child's grade is read.
test.describe('Timed set — refusals', () => {
  test.use({ studentProfile: TEST_STUDENTS.student_test_gr9 });

  test('anything unexpected is refused kindly, and nothing is started', async ({ authenticatedPage: page }) => {
    for (const data of [
      { type: 'timed' },
      { type: 'timed', topic: 'gr5_mixed' },
      { type: 'timed', topic: 'not-a-topic' },
      { type: 'timed', topic: 'gr5_fractions', year: 2019 },
      { type: 'quick', topic: 'gr5_fractions' },
    ]) {
      const { status, body } = await startBody(page, data);
      expect(status, JSON.stringify(data)).toBe(400);
      expect(body?.error ?? '', JSON.stringify(data)).not.toMatch(/wrong|incorrect|failed/i);
    }
  });
});
