import type { BrowserContext, Page, Route } from '@playwright/test';
import { test, expect, publicTest, publicExpect } from '../fixtures/auth';
import { tapUntilVisible } from '../helpers/wait';
import { TEST_STUDENTS } from '../fixtures/test-students';
import { LOOK_COOKIE, canSignIn, htmlLook, isChooserOn, useAdventure } from './lookHelpers';

// "Pick your look": Notebook or Adventure (src/components/look/, src/lib/look/).
//
// With the chooser on (the default: LOOK_CHOOSER unset or anything but "off"): a
// child who has not chosen is drawn in Notebook; the chooser is the last step of sign-up, with nothing
// pre-selected and "Carry on" inactive until a look is picked; picking switches
// the whole screen at once and is announced; the Profile "Look" row and the
// laptop sidebar switch change it back; the choice is kept in the `ms_look`
// cookie and survives a reload.
// With LOOK_CHOOSER=off: none of that appears, <html> carries no data-look at all (exactly
// as before looks existed) and the app shell draws Notebook.
//
// No test here makes an account: sign-up's two requests (POST /api/students and
// POST /api/student/session) are answered by the test itself, and the quiz is
// skipped so no answers are sent. The signed-in tests only read and change the
// look cookie; they use an existing test child and skip without a sign-in.

const FAKE_CHILD = { id: 'e2e_look_not_a_real_child', name: 'Testy' };

/** Answer sign-up's requests in the browser, so no account is ever made. */
async function fakeSignUp(page: Page): Promise<void> {
  await page.route(/\/api\/diagnostic\?/, (route) => route.abort());
  await page.route('**/api/students', (route: Route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 200, json: { id: FAKE_CHILD.id, name: FAKE_CHILD.name, grade: 5 } })
      : route.abort(),
  );
  await page.route('**/api/student/session', (route: Route) => route.fulfill({ status: 200, json: { ok: true } }));
  // The shell asks who is signed in once the id is stored; there is nobody.
  await page.route(/\/api\/home\?shell=1/, (route: Route) => route.fulfill({ status: 401, json: {} }));
}

/** From /start to a filled sign-up form, skipping the quiz, then "Create my account". */
async function signUpToTheEnd(page: Page): Promise<void> {
  await page.goto('/start', { waitUntil: 'domcontentloaded' });
  await tapUntilVisible(
    page.getByRole('button', { name: "Let's go!" }),
    page.getByRole('heading', { name: 'Which grade are you in?' }),
  );
  await page.getByRole('button', { name: 'Grade 5', exact: true }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await page.getByRole('button', { name: 'Skip the quiz' }).click({ timeout: 20_000 });

  await page.getByLabel('Your first name').fill(FAKE_CHILD.name);
  await page.getByLabel("A parent's email").fill('parent@example.com');
  await page.getByLabel('Choose a PIN with 4 numbers').fill('4826');
  await page.getByRole('button', { name: 'Create my account' }).click();
}

async function lookCookie(context: BrowserContext): Promise<string | undefined> {
  return (await context.cookies()).find((c) => c.name === LOOK_COOKIE)?.value;
}

function announcement(page: Page, lookName: string) {
  return page.getByRole('status').filter({ hasText: `Your look is now ${lookName}.` });
}

// ─── Switch on ──────────────────────────────────────────────────────────────

publicTest.describe('Look chooser — switch on: sign-up', () => {
  publicTest.use({ serviceWorkers: 'block' });

  publicTest.beforeEach(async ({ request }) => {
    publicTest.skip(!(await isChooserOn(request)), 'LOOK_CHOOSER is off');
  });

  publicTest('sign-up ends on "Pick your look": nothing chosen, "Carry on" waits', async ({ page }) => {
    await fakeSignUp(page);
    await signUpToTheEnd(page);

    await publicExpect(page.getByRole('heading', { name: 'Pick your look' })).toBeVisible({ timeout: 15_000 });
    const cards = page.getByRole('radiogroup', { name: 'Pick your look' }).getByRole('radio');
    await publicExpect(cards).toHaveCount(2);
    await publicExpect(page.getByRole('radio', { name: 'Notebook' })).toHaveAttribute('aria-checked', 'false');
    await publicExpect(page.getByRole('radio', { name: 'Adventure' })).toHaveAttribute('aria-checked', 'false');
    await publicExpect(page.getByRole('button', { name: 'Carry on' })).toBeDisabled();
    await publicExpect(page.getByText('Pick one to carry on.')).toBeVisible();
  });

  publicTest('picking Adventure switches the screen, says so, and is kept after a reload', async ({ page }) => {
    await fakeSignUp(page);
    await signUpToTheEnd(page);
    await publicExpect(page.getByRole('heading', { name: 'Pick your look' })).toBeVisible({ timeout: 15_000 });

    await page.getByRole('radio', { name: 'Adventure' }).click();
    await publicExpect(page.locator('html')).toHaveAttribute('data-look', 'world');
    await publicExpect(page.getByRole('radio', { name: 'Adventure' })).toHaveAttribute('aria-checked', 'true');
    await publicExpect(announcement(page, 'Adventure')).toHaveCount(1);
    await publicExpect.poll(() => lookCookie(page.context())).toBe('world');

    // "Carry on" goes Home. (Home itself needs a real account; only the move is checked.)
    const carryOn = page.getByRole('button', { name: 'Carry on' });
    await publicExpect(carryOn).toBeEnabled();
    const toHome = page.waitForRequest((r) => new URL(r.url()).pathname === '/home');
    await carryOn.click();
    await toHome;

    // The choice is kept on this device, but a page before sign-in is always Notebook (owner
    // rule, 1 Jan 2027). Sign-up here is pretend, so nobody is signed in on the next load.
    publicExpect(await lookCookie(page.context())).toBe('world');
    await page.goto('/student/login', { waitUntil: 'domcontentloaded' });
    publicExpect(await htmlLook(page)).toBe('notebook');
    await publicExpect(page.locator('[data-shell]').first()).toHaveAttribute('data-look', 'notebook');
    await page.reload({ waitUntil: 'domcontentloaded' });
    publicExpect(await htmlLook(page)).toBe('notebook');
  });
});

publicTest.describe('Look chooser — switch on: laptop sidebar (no database)', () => {
  publicTest.beforeEach(async ({ request }) => {
    publicTest.skip(!(await isChooserOn(request)), 'LOOK_CHOOSER is off');
  });

  publicTest('the sidebar switch changes Adventure back to Notebook', async ({ page, baseURL }) => {
    // A story page in the real app shell, with the shell's "who is signed in"
    // answered by the test (a pretend Grade 5 child; nothing is stored).
    const kid = TEST_STUDENTS.student_test_gr5;
    await page.addInitScript((id: string) => localStorage.setItem('mathspark_student_id', id), kid.id);
    await page.route('**/api/**', (route: Route) =>
      /\/api\/home\?shell=1/.test(route.request().url())
        ? route.fulfill({
            status: 200,
            json: { student: { id: kid.id, name: kid.name, grade: kid.grade, avatarColor: '#3B82F6', totalXP: 0, leagueTier: 1 } },
          })
        : /\/api\/look$/.test(route.request().url())
          ? route.continue()
          : /\/api\/auth\/session/.test(route.request().url())
            ? route.fulfill({ status: 200, json: {} })
            : route.fulfill({ status: 404, json: {} }),
    );
    await useAdventure(page.context(), baseURL);
    await page.setViewportSize({ width: 1440, height: 900 });

    const res = await page.goto('/dev/ui', { waitUntil: 'domcontentloaded' });
    publicTest.skip(res?.status() === 404, 'The developer pages are closed on this build');
    publicExpect(await htmlLook(page)).toBe('world');

    const sidebar = page.getByRole('radiogroup', { name: 'Look', exact: true });
    await publicExpect(sidebar).toBeVisible({ timeout: 15_000 });
    await publicExpect(sidebar.getByRole('radio', { name: 'Adventure' })).toHaveAttribute('aria-checked', 'true');

    await sidebar.getByRole('radio', { name: 'Notebook' }).click();
    await publicExpect(page.locator('html')).toHaveAttribute('data-look', 'notebook');
    await publicExpect(sidebar.getByRole('radio', { name: 'Notebook' })).toHaveAttribute('aria-checked', 'true');
    await publicExpect(announcement(page, 'Notebook')).toHaveCount(1);
    await publicExpect.poll(() => lookCookie(page.context())).toBe('notebook');

    await page.reload({ waitUntil: 'domcontentloaded' });
    publicExpect(await htmlLook(page)).toBe('notebook');
  });
});

test.describe('Look chooser — switch on: signed in', () => {
  test.use({ studentProfile: TEST_STUDENTS.student_test_gr5 });

  test.beforeEach(async ({ request }) => {
    test.skip(!canSignIn(), 'No sign-in on this machine (needs NEXTAUTH_SECRET or E2E_LOCAL_SIGNUP)');
    test.skip(!(await isChooserOn(request)), 'LOOK_CHOOSER is off');
  });

  test('the Profile "Look" row changes Adventure back to Notebook', async ({ authenticatedPage: page, baseURL }) => {
    await useAdventure(page.context(), baseURL);
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'My profile' })).toBeVisible({ timeout: 15_000 });
    expect(await htmlLook(page)).toBe('world');

    const row = page.getByRole('button', { name: /^Look/ }).filter({ hasText: 'Change' });
    await expect(row).toContainText('Adventure', { timeout: 15_000 });
    await row.click();

    const dialog = page.getByRole('dialog', { name: 'Pick your look' });
    await expect(dialog).toBeVisible();
    // Away from sign-up the kept choice shows as chosen.
    await expect(dialog.getByRole('radio', { name: 'Adventure' })).toHaveAttribute('aria-checked', 'true');
    await dialog.getByRole('radio', { name: 'Notebook' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-look', 'notebook');
    await expect(announcement(page, 'Notebook')).toHaveCount(1);
    await dialog.getByRole('button', { name: 'Carry on' }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText('Notebook');

    await page.reload({ waitUntil: 'domcontentloaded' });
    expect(await htmlLook(page)).toBe('notebook');
  });

  test('a child with no look cookie sees Notebook and the new-look note, and can pick Adventure in Profile', async ({
    authenticatedPage: page,
  }) => {
    // The chooser is on by default, but not choosing still means Notebook.
    await page.context().clearCookies({ name: LOOK_COOKIE });
    await page.context().clearCookies({ name: 'ms_look_note' });
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    expect(await htmlLook(page)).toBe('notebook');
    await expect(page.locator('[data-shell]').first()).toHaveAttribute('data-look', 'notebook');
    await expect(page.getByRole('complementary', { name: 'New: choose your look' })).toBeVisible({ timeout: 15_000 });

    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'My profile' })).toBeVisible({ timeout: 15_000 });
    expect(await htmlLook(page)).toBe('notebook');
    const row = page.getByRole('button', { name: /^Look/ }).filter({ hasText: 'Change' });
    await expect(row).toContainText('Notebook', { timeout: 15_000 });
    await row.click();

    const dialog = page.getByRole('dialog', { name: 'Pick your look' });
    await expect(dialog).toBeVisible();
    // Nothing chosen yet, so nothing is pre-selected.
    await expect(dialog.getByRole('radio', { name: 'Notebook' })).toHaveAttribute('aria-checked', 'false');
    await expect(dialog.getByRole('radio', { name: 'Adventure' })).toHaveAttribute('aria-checked', 'false');
    await dialog.getByRole('radio', { name: 'Adventure' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-look', 'world');
    await expect.poll(() => lookCookie(page.context())).toBe('world');
    await dialog.getByRole('button', { name: 'Carry on' }).click();
    await expect(row).toContainText('Adventure');

    await page.reload({ waitUntil: 'domcontentloaded' });
    expect(await htmlLook(page)).toBe('world');
  });

  test('the laptop sidebar switch changes the look', async ({ authenticatedPage: page, baseURL }) => {
    await useAdventure(page.context(), baseURL);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'My profile' })).toBeVisible({ timeout: 15_000 });

    const sidebar = page.getByRole('radiogroup', { name: 'Look', exact: true });
    await expect(sidebar.getByRole('radio', { name: 'Adventure' })).toHaveAttribute('aria-checked', 'true');
    await sidebar.getByRole('radio', { name: 'Notebook' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-look', 'notebook');
    await sidebar.getByRole('radio', { name: 'Adventure' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-look', 'world');
    await expect(announcement(page, 'Adventure')).toHaveCount(1);
  });
});

// ─── Switch off (LOOK_CHOOSER=off: CI's main job) ──────────────────────────────────────────────────

publicTest.describe('Look chooser — switch off', () => {
  publicTest.use({ serviceWorkers: 'block' });

  publicTest.beforeEach(async ({ request }) => {
    publicTest.skip(await isChooserOn(request), 'LOOK_CHOOSER is on');
  });

  publicTest('sign-up goes straight Home with no "Pick your look" step', async ({ page }) => {
    await fakeSignUp(page);
    const toHome = page.waitForRequest((r) => new URL(r.url()).pathname === '/home');
    await signUpToTheEnd(page);
    await toHome;
    await publicExpect(page.getByRole('heading', { name: 'Pick your look' })).toHaveCount(0);
  });

  publicTest('<html> has no data-look and the shell draws Notebook', async ({ page }) => {
    await page.goto('/start', { waitUntil: 'domcontentloaded' });
    await publicExpect(page.getByRole('button', { name: "Let's go!" })).toBeVisible({ timeout: 15_000 });
    publicExpect(await htmlLook(page)).toBeNull();
    await publicExpect(page.locator('[data-shell]').first()).toHaveAttribute('data-look', 'notebook');
  });

  publicTest('choosing a look is refused and keeps nothing', async ({ request }) => {
    const res = await request.post('/api/look', { data: { look: 'world' } });
    publicExpect(res.status()).toBe(503);
    publicExpect(res.headers()['set-cookie'] ?? '').not.toContain(LOOK_COOKIE);
  });
});

test.describe('Look chooser — switch off: signed in', () => {
  test.beforeEach(async ({ request }) => {
    test.skip(!canSignIn(), 'No sign-in on this machine (needs NEXTAUTH_SECRET or E2E_LOCAL_SIGNUP)');
    test.skip(await isChooserOn(request), 'LOOK_CHOOSER is on');
  });

  test('Profile has no "Look" row and the laptop sidebar no switch', async ({ authenticatedPage: page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'My profile' })).toBeVisible({ timeout: 15_000 });
    // The sidebar is there (the child's card links to the profile) but carries no look switch.
    await expect(page.getByRole('link', { name: /Your profile/ }).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('radiogroup', { name: 'Look', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Look/ }).filter({ hasText: 'Change' })).toHaveCount(0);
    expect(await htmlLook(page)).toBeNull();
  });
});
