import { test, expect } from '../fixtures/auth';
import { waitForDataLoad } from '../helpers/wait';

// "My profile": the child's own things first (me, my exam and goals, sound,
// leaderboard, my topics), then everything a grown-up looks after under
// "For parents" (parent email, change grade, log out). There is no WhatsApp field.
//
// These tests never save anything: they open and close things, and leave
// choices that save by themselves (the goal pills, the toggles) alone.

test.describe('Profile — me', () => {
  test('header says "My profile" and has a back arrow', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('heading', { level: 1, name: 'My profile' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Go back' })).toBeVisible();
  });

  test('shows the student name, grade and league', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const me = page.getByRole('region', { name: 'Me', exact: true });
    await expect(me).toBeVisible({ timeout: 15_000 });
    await expect(me.getByText(/aarav/i).first()).toBeVisible();
    await expect(me.getByText(/^Grade 4/)).toBeVisible();
    await expect(me.getByText(/(Bronze|Silver|Gold|Diamond|Champion) league/i)).toBeVisible();
  });

  test('shows when the child joined', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(
      page.getByRole('region', { name: 'Me', exact: true }).getByText(/^Here since /),
    ).toBeVisible({ timeout: 15_000 });
  });
});

test.describe('Profile — change my name', () => {
  test('"Change my name" opens a dialog with the name filled in', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await page.getByRole('button', { name: 'Change my name' }).click();

    const dialog = page.getByRole('dialog', { name: 'Change your name' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await expect(dialog.getByLabel('Your name')).not.toHaveValue('');
    await expect(dialog.getByLabel('Leaderboard name')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
  });

  test('Cancel closes the dialog without changes', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const nameBefore = await page.getByRole('region', { name: 'Me', exact: true }).locator('p').first().textContent();

    await page.getByRole('button', { name: 'Change my name' }).click();
    const dialog = page.getByRole('dialog', { name: 'Change your name' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await dialog.getByLabel('Your name').fill('Someone Else');
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Me', exact: true }).locator('p').first()).toHaveText(nameBefore ?? '');
  });
});

test.describe('Profile — my exam and goals', () => {
  test('My exam has a name, a date and a target score', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const exam = page.getByRole('region', { name: 'My exam', exact: true });
    await expect(exam).toBeVisible({ timeout: 15_000 });
    await expect(exam.getByLabel('Exam name')).toBeVisible();
    await expect(exam.getByLabel('Exam date')).toBeVisible();

    const scores = exam.getByRole('group', { name: 'My target score (out of 40)' });
    for (const score of ['25', '30', '35', '38']) {
      await expect(scores.getByRole('button', { name: score, exact: true })).toBeVisible();
    }
    await expect(exam.getByRole('button', { name: 'Save my exam' })).toBeVisible();
  });

  test('tapping a target score marks it as chosen', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    // Not saved until "Save my exam" is pressed, which this test never does.
    const pill35 = page.getByRole('button', { name: '35', exact: true });
    await expect(pill35).toBeVisible({ timeout: 15_000 });
    await pill35.click();
    await expect(pill35).toHaveAttribute('aria-pressed', 'true');
  });

  test('My goals offers the daily time, the session length and the best time', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const goals = page.getByRole('region', { name: 'My goals', exact: true });
    await expect(goals).toBeVisible({ timeout: 15_000 });

    const daily = goals.getByRole('group', { name: 'How long I practise each day' });
    await expect(daily.getByRole('button')).toHaveCount(4);
    await expect(daily.getByRole('button', { name: '20 min', exact: true })).toBeVisible();
    // Exactly one choice is the current one.
    await expect(daily.locator('button[aria-pressed="true"]')).toHaveCount(1);

    await expect(goals.getByRole('group', { name: 'How long one practice lasts' }).getByRole('button')).toHaveCount(4);

    const bestTime = goals.getByRole('group', { name: 'My best time to practise' });
    for (const time of ['Morning', 'Afternoon', 'Evening']) {
      await expect(bestTime.getByRole('button', { name: time })).toBeVisible();
    }
  });
});

test.describe('Profile — sound, leaderboard and topics', () => {
  test('the sound and voice section is there', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(
      page.getByRole('region', { name: "Sound and Sparky's voice" }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('the leaderboard section offers to hide the child', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const board = page.getByRole('region', { name: 'Leaderboard', exact: true });
    await expect(board).toBeVisible({ timeout: 15_000 });
    await expect(board.getByText('Hide me from the leaderboard').first()).toBeVisible();
    await expect(board.getByText(/can see your rank/)).toBeVisible();
  });

  test('the two topic pickers are there, closed', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByText('Topics I find hard').first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Topics I'm confident in").first()).toBeVisible();
  });

  test('"Chat with Sparky" opens /chat', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const chatLink = page.locator('main a[href="/chat"]').filter({ hasText: 'Chat with Sparky' });
    await expect(chatLink).toBeVisible({ timeout: 15_000 });
    await chatLink.click();
    await page.waitForURL(/\/chat$/, { timeout: 15_000 });
  });
});

test.describe('Profile — for parents', () => {
  test('the parents\' things come last, together', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const forParents = page.getByRole('heading', { name: 'For parents' });
    await expect(forParents).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Ask a grown-up to help with these.')).toBeVisible();

    // "For parents" sits below the child's own sections.
    const order = await page.evaluate(() => {
      const headings = Array.from(document.querySelectorAll('main h2, main h3')).map((h) => (h.textContent || '').trim());
      return { parents: headings.indexOf('For parents'), exam: headings.indexOf('My exam and goals') };
    });
    expect(order.exam).toBeGreaterThanOrEqual(0);
    expect(order.parents).toBeGreaterThan(order.exam);
  });

  test('the parent email is shown partly hidden, changeable only as the rules allow, and there is no WhatsApp field', async ({
    authenticatedPage: page,
  }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    // Test children belong to a parent account (CI) or signed up with an email
    // (local), so there is always an address on record, partly hidden, and no box
    // to type in until asked.
    const card = page.getByRole('region', { name: 'Parent email' });
    await expect(card).toBeVisible({ timeout: 15_000 });
    await expect(card).toContainText('•••••@');
    await expect(card.locator('input')).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Save email' })).toHaveCount(0);
    const change = card.getByRole('button', { name: 'Change the parent email' });
    if (await card.getByText('A grown-up can change this from the parent dashboard.').count()) {
      // Linked to a parent account: the child cannot change it at all.
      await expect(change).toHaveCount(0);
    } else {
      // Signed up alone: the child can change it, with their own PIN (checked by the server).
      await expect(card).toContainText('You can change it here with your PIN.');
      await expect(change).toBeVisible();
      await change.click();
      await expect(card.getByLabel('New parent email')).toBeVisible();
      await expect(card.getByLabel('Your 4-digit PIN')).toHaveAttribute('type', 'password');
      await card.getByRole('button', { name: 'Cancel' }).click();
      await expect(card.locator('input')).toHaveCount(0);
    }
    await expect(card.getByRole('button', { name: 'Send my progress to my grown-up' })).toBeVisible();

    await expect(page.getByText(/whatsapp/i)).toHaveCount(0);
    await expect(page.locator('input[type="tel"]')).toHaveCount(0);
  });

  // Test children belong to a parent account (CI) or signed up alone (local).
  // Linked: the grade is shown and only a grown-up changes it. Alone: Grades 2
  // to 9, and a change asks first, with the child's own PIN (checked by the server).
  test('the grade is shown, and changeable only as the rules allow', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const locked = page.getByRole('region', { name: 'My grade' });
    const grades = page.getByRole('group', { name: 'Change grade' });
    await expect(locked.or(grades)).toBeVisible({ timeout: 15_000 });
    if (await locked.count()) {
      await expect(locked).toContainText('Grade 4');
      await expect(locked).toContainText('A grown-up can change your grade from the parent dashboard.');
      await expect(locked.getByRole('button')).toHaveCount(0);
      await expect(grades).toHaveCount(0);
    } else {
      await expect(grades.getByRole('button')).toHaveCount(8);
      await expect(grades.getByRole('button', { name: 'Grade 4', exact: true })).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('changing grade (signed up alone) asks first with the PIN, and "Keep Grade 4" changes nothing', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const locked = page.getByRole('region', { name: 'My grade' });
    const grades = page.getByRole('group', { name: 'Change grade' });
    await expect(locked.or(grades)).toBeVisible({ timeout: 15_000 });
    test.skip(await locked.count() > 0, 'Linked to a parent account: only a grown-up changes the grade.');
    await grades.getByRole('button', { name: 'Grade 5', exact: true }).click();

    const ask = page.getByRole('alertdialog', { name: 'Change grade' });
    await expect(ask).toContainText('Change to Grade 5?');
    await expect(ask.getByLabel('Your 4-digit PIN')).toHaveAttribute('type', 'password');
    await expect(ask.getByRole('button', { name: 'Yes, change' })).toBeDisabled();
    await ask.getByRole('button', { name: 'Keep Grade 4' }).click();

    await expect(ask).toHaveCount(0);
    await expect(grades.getByRole('button', { name: 'Grade 4', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });

  test('log out button is there', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible({ timeout: 15_000 });
  });
});
