import type { Page } from '@playwright/test';
import { publicTest, publicExpect } from '../fixtures/auth';
import { tapUntilVisible } from '../helpers/wait';

// Onboarding (/start) is five steps: welcome → grade → quiz (5 questions) →
// results → sign-up, then /home. The step order lives in src/app/(app)/start/flow.ts.
//
// These tests never press "Create my account" with a complete form, so they
// never make an account.

const QUIZ_LENGTH = 5;

async function openGradeStep(page: Page): Promise<void> {
  await page.goto('/start', { waitUntil: 'domcontentloaded' });
  await tapUntilVisible(
    page.getByRole('button', { name: "Let's go!" }),
    page.getByRole('heading', { name: 'Which grade are you in?' }),
  );
}

async function startQuiz(page: Page, grade = 4): Promise<void> {
  await openGradeStep(page);
  await page.getByRole('button', { name: `Grade ${grade}`, exact: true }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
}

/** Tap the first answer of each question until the results show. */
async function answerWholeQuiz(page: Page): Promise<void> {
  for (let n = 1; n <= QUIZ_LENGTH; n++) {
    await publicExpect(page.getByText(`Question ${n} of ${QUIZ_LENGTH}`)).toBeVisible({ timeout: 20_000 });
    // The answer cards carry a letter badge; "A" is always there.
    const firstOption = page.locator('main button, div.min-h-screen button').filter({ hasText: /^A/ }).first();
    await publicExpect(firstOption).toBeEnabled({ timeout: 20_000 });
    await firstOption.click();
    // Once marked, the cards lock until the next question arrives.
    if (n < QUIZ_LENGTH) {
      await publicExpect(page.getByText(`Question ${n + 1} of ${QUIZ_LENGTH}`)).toBeVisible({ timeout: 20_000 });
    }
  }
}

publicTest.describe('Onboarding — Welcome', () => {
  publicTest('welcome shows Sparky, the time it takes and both ways in', async ({ page }) => {
    await page.goto('/start', { waitUntil: 'domcontentloaded' });

    await publicExpect(page.getByRole('heading', { name: /I'm Sparky/ })).toBeVisible({ timeout: 10_000 });
    await publicExpect(page.getByText(/find out what you already know/i).first()).toBeVisible();
    await publicExpect(page.getByText(/Five quick questions, about 2 minutes/i)).toBeVisible();
    await publicExpect(page.getByRole('button', { name: "Let's go!" })).toBeVisible();
    await publicExpect(page.getByRole('link', { name: 'I already have an account' })).toBeVisible();
  });

  publicTest('"I already have an account" goes to student sign in', async ({ page }) => {
    await page.goto('/start', { waitUntil: 'domcontentloaded' });

    await page.getByRole('link', { name: 'I already have an account' }).click();
    await page.waitForURL(/\/student\/login/, { timeout: 15_000 });
    await publicExpect(page.getByRole('heading', { name: 'Welcome back!' })).toBeVisible({ timeout: 10_000 });
  });

  publicTest("Let's go! moves on to the grade step", async ({ page }) => {
    await openGradeStep(page);
    await publicExpect(page.getByRole('progressbar', { name: 'How far along you are' })).toBeVisible();
  });
});

publicTest.describe('Onboarding — Grade', () => {
  publicTest.beforeEach(async ({ page }) => {
    await openGradeStep(page);
  });

  publicTest('shows a button for each of Grades 2 to 9', async ({ page }) => {
    for (const grade of [2, 3, 4, 5, 6, 7, 8, 9]) {
      await publicExpect(page.getByRole('button', { name: `Grade ${grade}`, exact: true })).toBeVisible();
    }
  });

  publicTest('the quiz cannot start until a grade is chosen', async ({ page }) => {
    const start = page.getByRole('button', { name: 'Start the quiz' });
    await publicExpect(start).toBeDisabled();

    const gr4 = page.getByRole('button', { name: 'Grade 4', exact: true });
    await publicExpect(gr4).toHaveAttribute('aria-pressed', 'false');
    await gr4.click();
    await publicExpect(gr4).toHaveAttribute('aria-pressed', 'true');
    await publicExpect(start).toBeEnabled();
  });

  publicTest('a grade outside 4 and 5 is still welcome', async ({ page }) => {
    await page.getByRole('button', { name: 'Grade 7', exact: true }).click();
    await publicExpect(page.getByText(/still welcome to try it/i)).toBeVisible();
    await publicExpect(page.getByRole('button', { name: 'Start the quiz' })).toBeEnabled();
  });

  publicTest('the back arrow returns to the welcome', async ({ page }) => {
    await page.getByRole('button', { name: 'Go back' }).click();
    await publicExpect(page.getByRole('button', { name: "Let's go!" })).toBeVisible({ timeout: 5_000 });
  });
});

publicTest.describe('Onboarding — Quiz, results and sign-up', () => {
  // The built app's service worker would answer the cut-off question fetch itself.
  publicTest.use({ serviceWorkers: 'block' });

  publicTest('five answers lead to the results, then to sign-up', async ({ page }) => {
    publicTest.setTimeout(120_000);
    await startQuiz(page, 4);
    await answerWholeQuiz(page);

    // Results: a score out of five and the one way forward.
    await publicExpect(page.getByText(`out of ${QUIZ_LENGTH} right`)).toBeVisible({ timeout: 20_000 });
    const save = page.getByRole('button', { name: 'Save my progress' });
    await publicExpect(save).toBeVisible();

    // The removed steps (goal, daily goal, practice time, league name) never show.
    await publicExpect(page.getByText(/what are you preparing for/i)).toHaveCount(0);

    await save.click();

    // Sign-up: first name, a parent's email, a 4-number PIN.
    await publicExpect(page.getByLabel('Your first name')).toBeVisible({ timeout: 10_000 });
    await publicExpect(page.getByLabel("A parent's email")).toBeVisible();
    await publicExpect(page.getByLabel('Choose a PIN with 4 numbers')).toBeVisible();
    await publicExpect(page.getByRole('button', { name: 'Create my account' })).toBeVisible();

    // The back arrow returns to the results.
    await page.getByRole('button', { name: 'Go back' }).click();
    await publicExpect(page.getByText(`out of ${QUIZ_LENGTH} right`)).toBeVisible({ timeout: 5_000 });
  });

  publicTest('when a question cannot load, the quiz can be skipped to sign-up', async ({ page }) => {
    // Only the question fetch (GET /api/diagnostic?...) is cut off.
    await page.route(/\/api\/diagnostic\?/, (route) => route.abort());
    await startQuiz(page, 5);

    await publicExpect(page.getByText("Sparky couldn't fetch that question")).toBeVisible({ timeout: 20_000 });
    await publicExpect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await page.getByRole('button', { name: 'Skip the quiz' }).click();

    await publicExpect(page.getByRole('heading', { name: 'Save my progress', level: 2 })).toBeVisible({ timeout: 10_000 });
  });

  publicTest('sign-up asks for each missing thing in turn, kindly', async ({ page }) => {
    await page.route(/\/api\/diagnostic\?/, (route) => route.abort());
    // Nothing may reach the server from this test.
    let accountRequests = 0;
    await page.route('**/api/students', (route) => { accountRequests++; return route.abort(); });

    await startQuiz(page, 4);
    await page.getByRole('button', { name: 'Skip the quiz' }).click();

    const create = page.getByRole('button', { name: 'Create my account' });
    const message = page.getByRole('alert').filter({ hasText: /please/i });
    await publicExpect(create).toBeVisible({ timeout: 10_000 });

    await create.click();
    await publicExpect(message).toHaveText('Please type your first name.');

    await page.getByLabel('Your first name').fill('Testy');
    await page.getByLabel("A parent's email").fill('not-an-email');
    await create.click();
    await publicExpect(message).toHaveText(/ask a grown-up to type their email/i);

    await page.getByLabel("A parent's email").fill('parent@example.com');
    await page.getByLabel('Choose a PIN with 4 numbers').fill('12');
    await create.click();
    await publicExpect(message).toHaveText('Please choose a PIN with 4 numbers.');

    // The PIN box takes numbers only, four at most.
    await page.getByLabel('Choose a PIN with 4 numbers').fill('');
    await page.getByLabel('Choose a PIN with 4 numbers').pressSequentially('12ab345');
    await publicExpect(page.getByLabel('Choose a PIN with 4 numbers')).toHaveValue('1234');

    publicExpect(accountRequests).toBe(0);
  });

  publicTest('sign-up links to student sign in', async ({ page }) => {
    await page.route(/\/api\/diagnostic\?/, (route) => route.abort());
    await startQuiz(page, 4);
    await page.getByRole('button', { name: 'Skip the quiz' }).click();

    await publicExpect(page.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/student/login');
  });
});
