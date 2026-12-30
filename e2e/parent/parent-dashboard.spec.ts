import { publicTest, publicExpect } from '../fixtures/auth';
import { MONETIZATION_ENABLED } from '../../src/lib/monetization';

// /parent/dashboard and /parent/add-child need a parent (NextAuth) session: the
// middleware (src/middleware.ts) sends anyone else to /auth/login with a
// callbackUrl. These tests have no parent session (signing in needs a parent's
// password), so the signed-in dashboard is marked fixme below.

publicTest.describe('Parent Dashboard — unauthenticated', () => {
  for (const route of ['/parent/dashboard', '/parent/add-child']) {
    publicTest(`${route} redirects to parent sign in`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });

      await page.waitForURL(/\/auth\/login(\?|$)/, { timeout: 20_000 });
      publicExpect(new URL(page.url()).searchParams.get('callbackUrl') ?? '').toContain(route);
      await publicExpect(page.getByRole('heading', { name: 'Parent sign in' })).toBeVisible({ timeout: 20_000 });
      await publicExpect(page.getByLabel('Email address', { exact: true })).toBeVisible();
      await publicExpect(page.getByLabel('Password', { exact: true })).toBeVisible();
    });
  }
});

publicTest.describe('Parent Dashboard — page structure', () => {
  publicTest('a direct visit does not crash on the way to sign in', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/parent/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/auth\/login/, { timeout: 20_000 });
    await publicExpect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible({ timeout: 20_000 });

    publicExpect(errors).toHaveLength(0);
  });

  publicTest.fixme('signed in, the dashboard lists the children', async () => {
    // Needs a parent NextAuth session (email + password sign-in against a test
    // parent account). The suite has no such account or secret yet.
  });
});

publicTest.describe('Parent — pricing link', () => {
  publicTest.skip(!MONETIZATION_ENABLED, 'Monetization is off: no pricing page');

  publicTest('/pricing accessible from parent context', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

    for (const plan of ['Starter', 'Advanced', 'Unlimited']) {
      await publicExpect(page.getByRole('region', { name: `${plan} plan` })).toBeVisible({ timeout: 15_000 });
    }
  });
});

publicTest.describe('Parent — auth pages', () => {
  publicTest('parent login page renders correctly', async ({ page }) => {
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });

    await publicExpect(page.getByRole('heading', { name: 'Parent sign in' })).toBeVisible({ timeout: 20_000 });
    await publicExpect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await publicExpect(page.getByLabel('Email address', { exact: true })).toBeVisible();
    await publicExpect(page.getByLabel('Password', { exact: true })).toBeVisible();
  });

  publicTest('parent register page renders correctly', async ({ page }) => {
    await page.goto('/auth/register', { waitUntil: 'domcontentloaded' });

    await publicExpect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible({ timeout: 20_000 });
    await publicExpect(page.getByLabel('Your name')).toBeVisible();
    await publicExpect(page.getByLabel('Email address', { exact: true })).toBeVisible();
    await publicExpect(page.getByLabel('Password', { exact: true })).toBeVisible();
  });

  publicTest('forgot password page renders correctly', async ({ page }) => {
    await page.goto('/auth/forgot-password', { waitUntil: 'domcontentloaded' });

    await publicExpect(page.getByRole('heading', { name: 'Forgot your password?' })).toBeVisible({ timeout: 20_000 });
    await publicExpect(page.getByLabel('Your email address')).toBeVisible();
  });
});
