import { publicTest, publicExpect } from '../fixtures/auth';

// /parent/[studentId] is the report a child shares with a parent. It opens only
// for the parent account the child was added to, so a signed-out visitor is
// asked to sign in and sees nothing about the child.
// (A signed-in parent needs a NextAuth session, which these tests do not have.)

publicTest.describe('Parent Child View — /parent/[studentId], signed out', () => {
  const studentId = 'student_001';

  publicTest('asks the visitor to sign in', async ({ page }) => {
    await page.goto(`/parent/${studentId}`, { waitUntil: 'domcontentloaded' });

    await publicExpect(
      page.getByRole('heading', { name: 'Sign in to see this report' }),
    ).toBeVisible({ timeout: 20_000 });
    await publicExpect(page.getByRole('link', { name: /Parent sign in/ })).toHaveAttribute('href', '/auth/login');
  });

  publicTest('shows nothing about the child', async ({ page }) => {
    await page.goto(`/parent/${studentId}`, { waitUntil: 'domcontentloaded' });

    await publicExpect(
      page.getByRole('heading', { name: 'Sign in to see this report' }),
    ).toBeVisible({ timeout: 20_000 });
    await publicExpect(page.getByText(/aarav/i)).toHaveCount(0);
    await publicExpect(page.getByText(/solved|streak|mastered/i)).toHaveCount(0);
  });

  publicTest('the report data needs a signed-in parent', async ({ request }) => {
    const res = await request.get(`/api/parent/report/${studentId}`);
    publicExpect(res.status()).toBe(401);
  });

  publicTest('an unknown student id gets the same sign-in screen', async ({ page }) => {
    await page.goto('/parent/invalid-student-99999', { waitUntil: 'domcontentloaded' });

    await publicExpect(
      page.getByRole('heading', { name: 'Sign in to see this report' }),
    ).toBeVisible({ timeout: 20_000 });
  });

  publicTest('the tab bar is not shown', async ({ page }) => {
    await page.goto(`/parent/${studentId}`, { waitUntil: 'domcontentloaded' });

    await publicExpect(
      page.getByRole('heading', { name: 'Sign in to see this report' }),
    ).toBeVisible({ timeout: 20_000 });
    await publicExpect(page.locator('nav[aria-label="Main"]')).toHaveCount(0);
  });
});
