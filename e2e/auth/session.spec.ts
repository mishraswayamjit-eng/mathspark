import { test, expect, publicTest, publicExpect } from '../fixtures/auth';
import { waitForDataLoad, tapUntilVisible } from '../helpers/wait';

/* ────────────────────────────────────────────────────────────────────────────
 * Signed out: the app's screens send a new visitor to onboarding
 * ──────────────────────────────────────────────────────────────────────────── */

publicTest.describe('Auth — signed-out visitors', () => {
  for (const route of ['/home', '/practice', '/progress']) {
    publicTest(`${route} sends a new visitor to /start`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.waitForURL(/\/start$/, { timeout: 20_000 });

      await publicExpect(page.getByRole('button', { name: "Let's go!" })).toBeVisible({ timeout: 10_000 });
    });
  }
});

/* ────────────────────────────────────────────────────────────────────────────
 * Marketing page: two clear ways to sign in
 * ──────────────────────────────────────────────────────────────────────────── */

publicTest.describe('Auth — sign-in choices on the front page', () => {
  publicTest('"Sign in" opens a menu: I\'m a student / I\'m a parent', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const signIn = page.getByRole('navigation').getByRole('button', { name: 'Sign in' });
    const menu = page.locator('#sign-in-choices');
    await publicExpect(signIn).toHaveAttribute('aria-expanded', 'false', { timeout: 15_000 });
    await tapUntilVisible(signIn, menu);

    await publicExpect(signIn).toHaveAttribute('aria-expanded', 'true');
    await publicExpect(menu.getByRole('link', { name: /I'm a student/ })).toHaveAttribute('href', '/student/login');
    await publicExpect(menu.getByRole('link', { name: /I'm a parent/ })).toHaveAttribute('href', '/auth/login');

    // Escape closes it again.
    await page.keyboard.press('Escape');
    await publicExpect(menu).toHaveCount(0);
  });

  publicTest('the menu\'s "I\'m a student" goes to student sign in', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const signIn = page.getByRole('navigation').getByRole('button', { name: 'Sign in' });
    const menu = page.locator('#sign-in-choices');
    await tapUntilVisible(signIn, menu);
    await menu.getByRole('link', { name: /I'm a student/ }).click();

    await page.waitForURL(/\/student\/login$/, { timeout: 20_000 });
    await publicExpect(page.getByRole('heading', { level: 1, name: 'Student sign in' })).toBeVisible({ timeout: 10_000 });
  });

  publicTest('the front page offers the free start and both sign-in choices in the open', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await publicExpect(
      page.getByRole('navigation').getByRole('link', { name: 'Try it free' }),
    ).toHaveAttribute('href', '/start');
    await publicExpect(page.getByRole('link', { name: 'Start practising, free' })).toHaveAttribute('href', '/start');

    await publicExpect(page.getByRole('heading', { name: 'Already have an account? Sign in' })).toBeVisible();
    await publicExpect(page.locator('a[href="/student/login"]').first()).toBeVisible();
    await publicExpect(page.locator('a[href="/auth/login"]').first()).toBeVisible();
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Student sign in
 * ──────────────────────────────────────────────────────────────────────────── */

publicTest.describe('Auth — student sign in', () => {
  publicTest('asks for the parent\'s email', async ({ page }) => {
    await page.goto('/student/login', { waitUntil: 'domcontentloaded' });

    await publicExpect(page.getByRole('heading', { level: 1, name: 'Student sign in' })).toBeVisible({ timeout: 10_000 });
    await publicExpect(page.getByRole('heading', { level: 2, name: 'Welcome back!' })).toBeVisible();
    await publicExpect(page.getByLabel("Parent's email address")).toBeVisible();
    await publicExpect(page.getByRole('button', { name: 'Find my profile' })).toBeVisible();
  });

  publicTest('an email with no profile gets a kind message', async ({ page }) => {
    await page.goto('/student/login', { waitUntil: 'networkidle' });

    const email = page.getByLabel("Parent's email address");
    const message = page.getByRole('alert').filter({ hasText: /profile|tries|finish/i });

    // The form posts to the server only once the page is live, so try until it answers.
    await publicExpect(async () => {
      await email.fill('nobody-here@example.com');
      await page.getByRole('button', { name: 'Find my profile' }).click();
      await publicExpect(message).toBeVisible({ timeout: 8_000 });
    }).toPass({ timeout: 40_000 });

    await publicExpect(message).toHaveText(
      "We couldn't find a profile for that email. Try the parent email you gave when you signed up.",
    );
    // Still on the email step: no list of children for an unknown email.
    await publicExpect(page.getByRole('heading', { name: 'Who are you?' })).toHaveCount(0);
  });

  publicTest('has a back arrow to the front page and links to parent sign in and /start', async ({ page }) => {
    await page.goto('/student/login', { waitUntil: 'domcontentloaded' });

    await publicExpect(page.getByRole('link', { name: 'Back to the front page' })).toHaveAttribute('href', '/');
    await publicExpect(page.getByRole('link', { name: 'Parent sign in' })).toHaveAttribute('href', '/auth/login');
    await publicExpect(page.getByRole('link', { name: 'Start here' })).toHaveAttribute('href', '/start');
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Parent sign in and account screens
 * ──────────────────────────────────────────────────────────────────────────── */

publicTest.describe('Auth — parent sign in', () => {
  publicTest('has email and password boxes with labels', async ({ page }) => {
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });

    await publicExpect(page.getByRole('heading', { level: 1, name: 'Parent sign in' })).toBeVisible({ timeout: 10_000 });
    await publicExpect(page.getByLabel('Email address')).toBeVisible();
    await publicExpect(page.getByLabel('Password')).toHaveAttribute('type', 'password');
    await publicExpect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  });

  publicTest('links to forgot password, a new parent account and student sign in', async ({ page }) => {
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });

    await publicExpect(page.getByRole('link', { name: 'Forgot your password?' })).toHaveAttribute('href', '/auth/forgot-password');
    await publicExpect(page.getByRole('link', { name: 'Create a parent account' })).toHaveAttribute('href', '/auth/register');
    await publicExpect(page.getByRole('link', { name: "I'm a student" })).toHaveAttribute('href', '/student/login');
  });

  publicTest('a sign-in that does not match gets a plain message', async ({ page }) => {
    await page.goto('/auth/login', { waitUntil: 'networkidle' });

    const message = page.getByRole('alert').filter({ hasText: /match|sign you in|finish/i });
    await publicExpect(async () => {
      await page.getByLabel('Email address').fill('nobody-here@example.com');
      await page.getByLabel('Password').fill('not-the-password-1');
      await page.getByRole('button', { name: 'Sign in' }).click();
      await publicExpect(message).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 45_000 });

    await publicExpect(message).toHaveText("That email or password doesn't match. Please try again.");
    publicExpect(new URL(page.url()).pathname).toBe('/auth/login');
  });

  publicTest('the parent account screen has its four boxes', async ({ page }) => {
    await page.goto('/auth/register', { waitUntil: 'domcontentloaded' });

    await publicExpect(page.getByRole('heading', { level: 1, name: 'Parent account' })).toBeVisible({ timeout: 10_000 });
    await publicExpect(page.getByRole('heading', { level: 2, name: 'Create your account' })).toBeVisible();
    for (const label of ['Your name', 'Email address', 'Password', 'Phone number (optional)']) {
      await publicExpect(page.getByLabel(label, { exact: true })).toBeVisible();
    }
    await publicExpect(page.getByRole('button', { name: 'Create account' })).toBeVisible();
    await publicExpect(page.getByRole('link', { name: 'Back to parent sign in' })).toHaveAttribute('href', '/auth/login');
  });

  publicTest('the reset password screen asks for an email', async ({ page }) => {
    await page.goto('/auth/forgot-password', { waitUntil: 'domcontentloaded' });

    await publicExpect(page.getByRole('heading', { level: 1, name: 'Reset password' })).toBeVisible({ timeout: 10_000 });
    await publicExpect(page.getByLabel('Your email address')).toBeVisible();
    await publicExpect(page.getByRole('button', { name: 'Send reset link' })).toBeVisible();
    await publicExpect(page.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute('href', '/auth/login');
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Authenticated session
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Auth — authenticated session', () => {
  test('authenticated user can access /home', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(
      page.getByRole('heading', { level: 1, name: /good (morning|afternoon|evening)/i }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('authenticated user can access /chapters', async ({ authenticatedPage: page }) => {
    await page.goto('/chapters', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    await expect(
      page.getByRole('heading', { level: 1, name: 'Pick a topic to practise' }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test('a signed-in child is sent from /start to Home', async ({ authenticatedPage: page }) => {
    await page.goto('/start', { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/home$/, { timeout: 20_000 });
  });

  test('localStorage has student data after auth', async ({ authenticatedPage: page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });

    const studentId = await page.evaluate(() =>
      localStorage.getItem('mathspark_student_id'),
    );
    const studentName = await page.evaluate(() =>
      localStorage.getItem('mathspark_student_name'),
    );

    // The device's copy matches the child the session belongs to (student_001
    // when the suite mints its own token; a fresh id when it signs up locally)
    const shell = await page.request.get('/api/home?shell=1');
    expect(shell.status()).toBe(200);
    const sessionId = ((await shell.json()) as { student?: { id?: string } }).student?.id;
    expect(sessionId).toBeTruthy();
    expect(studentId).toBe(sessionId);
    expect(studentName).toBe('Aarav Sharma');
  });

  test('cookie is set with correct name and flags', async ({ authenticatedPage: page }) => {
    const cookies = await page.context().cookies();
    const authCookie = cookies.find((c) => c.name === 'mathspark_student_token');

    expect(authCookie).toBeTruthy();
    expect(authCookie!.httpOnly).toBe(true);
    expect(authCookie!.path).toBe('/');
  });
});

/* ────────────────────────────────────────────────────────────────────────────
 * Logout
 * ──────────────────────────────────────────────────────────────────────────── */

test.describe('Auth — logout', () => {
  test('profile page shows student name and has logout', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    // The "Me" card (the rail's profile link also carries the name, hidden on a phone)
    await expect(page.getByRole('region', { name: 'Me' }).getByText('Aarav Sharma', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible({ timeout: 10_000 });
  });

  test('logging out ends the session and returns to /start', async ({ authenticatedPage: page }) => {
    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await waitForDataLoad(page);

    const logoutBtn = page.getByRole('button', { name: 'Log out' });
    await expect(logoutBtn).toBeVisible({ timeout: 10_000 });
    await logoutBtn.click();

    await page.waitForURL(/\/start$/, { timeout: 20_000 });

    // The session cookie is gone, and so is this device's copy of the child.
    const cookies = await page.context().cookies();
    const authCookie = cookies.find((c) => c.name === 'mathspark_student_token');
    expect(!authCookie || authCookie.value === '').toBeTruthy();

    // The app's screens no longer open: Home sends the visitor to sign in again.
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/(student\/login|start)$/, { timeout: 20_000 });
    await expect(page.getByRole('heading', { name: /good (morning|afternoon|evening)/i })).toHaveCount(0);
  });
});
