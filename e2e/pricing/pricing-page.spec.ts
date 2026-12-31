import { publicTest, publicExpect } from '../fixtures/auth';
import { MONETIZATION_ENABLED } from '../../src/lib/monetization';

// The pricing page follows the app's monetization switch (src/lib/monetization.ts).
// Switched off: /pricing sends visitors to the home page and the page tests below
// are skipped (the page is not shown at all). Switched on: the page tests run.
publicTest.describe('Pricing — switched off', () => {
  publicTest.skip(MONETIZATION_ENABLED, 'Monetization is on: the pricing page is shown');

  publicTest('/pricing sends visitors to the home page', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });
    await page.waitForURL((url) => url.pathname === '/', { timeout: 15_000 });
    await publicExpect(page.getByRole('link', { name: /start free trial/i })).toHaveCount(0);
    await publicExpect(page.getByRole('region', { name: /plan$/i })).toHaveCount(0);
  });
});

const PLANS = ['Starter', 'Advanced', 'Unlimited'] as const;

publicTest.describe('Pricing — page load', () => {
  publicTest.skip(!MONETIZATION_ENABLED, 'Monetization is off: no pricing page');

  publicTest('shows main heading', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

    await publicExpect(
      page.getByRole('heading', { name: /IPM prep for a fraction of coaching costs/i }),
    ).toBeVisible({ timeout: 15_000 });
  });

  publicTest('shows 3 plan cards: Starter, Advanced, Unlimited', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

    for (const plan of PLANS) {
      const card = page.getByRole('region', { name: `${plan} plan` });
      await publicExpect(card).toBeVisible({ timeout: 15_000 });
      await publicExpect(card.getByRole('heading', { name: plan, exact: true })).toBeVisible();
    }
  });

  publicTest('Advanced plan shows the Most popular badge', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

    await publicExpect(
      page.getByRole('region', { name: 'Advanced plan' }).getByText('Most popular', { exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    // Only the one plan carries it
    await publicExpect(page.getByText('Most popular', { exact: true })).toHaveCount(1);
  });

  publicTest('every plan has a Start free trial link to sign-up', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

    for (const plan of PLANS) {
      const trial = page.getByRole('region', { name: `${plan} plan` }).getByRole('link', { name: 'Start free trial' });
      await publicExpect(trial).toBeVisible({ timeout: 15_000 });
      await publicExpect(trial).toHaveAttribute('href', '/auth/register');
    }
  });

  publicTest('plan features are marked included or not included', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

    // The ticks and crosses are icons; each carries a screen-reader word
    const starter = page.getByRole('region', { name: 'Starter plan' });
    await publicExpect(starter).toBeVisible({ timeout: 15_000 });
    await publicExpect(starter.getByText('Included', { exact: true }).first()).toBeAttached();
    await publicExpect(starter.getByText('Not included', { exact: true }).first()).toBeAttached();
  });
});

publicTest.describe('Pricing — toggle', () => {
  publicTest.skip(!MONETIZATION_ENABLED, 'Monetization is off: no pricing page');

  publicTest('monthly/annual toggle visible, Monthly picked first', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

    const choice = page.getByRole('group', { name: 'How to pay' });
    await publicExpect(choice).toBeVisible({ timeout: 15_000 });
    await publicExpect(choice.getByRole('button', { name: 'Monthly' })).toHaveAttribute('aria-pressed', 'true');
    await publicExpect(choice.getByRole('button', { name: /Annual/ })).toHaveAttribute('aria-pressed', 'false');
  });

  publicTest('choosing Annual shows the yearly price and a lower monthly price', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

    const choice = page.getByRole('group', { name: 'How to pay' });
    await publicExpect(choice.getByRole('button', { name: /Annual/ })).toContainText('Save 20%', { timeout: 15_000 });

    const advanced = page.getByRole('region', { name: 'Advanced plan' });
    const priceText = async () => (await advanced.getByText(/^₹[\d,]+$/).first().textContent()) ?? '';
    const monthly = Number((await priceText()).replace(/[^\d]/g, ''));
    await publicExpect(advanced.getByText(/\/yr$/)).toHaveCount(0);

    await choice.getByRole('button', { name: /Annual/ }).click();
    await publicExpect(choice.getByRole('button', { name: /Annual/ })).toHaveAttribute('aria-pressed', 'true');
    await publicExpect(advanced.getByText(/^₹[\d,]+\/yr$/)).toBeVisible();
    const annualMonthly = Number((await priceText()).replace(/[^\d]/g, ''));
    publicExpect(annualMonthly).toBeLessThan(monthly);
  });
});

publicTest.describe('Pricing — features & FAQ', () => {
  publicTest.skip(!MONETIZATION_ENABLED, 'Monetization is off: no pricing page');

  publicTest('compare all features opens the comparison table', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

    const compareBtn = page.getByRole('button', { name: 'Compare all features' });
    await publicExpect(compareBtn).toHaveAttribute('aria-expanded', 'false', { timeout: 15_000 });
    await publicExpect(page.getByRole('table')).toHaveCount(0);

    await compareBtn.click();
    await publicExpect(compareBtn).toHaveAttribute('aria-expanded', 'true');
    const table = page.getByRole('table');
    await publicExpect(table).toBeVisible();
    await publicExpect(table.getByRole('columnheader', { name: 'Feature' })).toBeVisible();
    for (const plan of PLANS) {
      await publicExpect(table.getByRole('columnheader', { name: plan })).toBeVisible();
    }
    // Ticks and crosses are icons with screen-reader words
    await publicExpect(table.getByText('Included', { exact: true }).first()).toBeAttached();
    await publicExpect(table.getByText('Not included', { exact: true }).first()).toBeAttached();
  });

  publicTest('FAQ questions are listed', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

    await publicExpect(page.getByRole('heading', { name: 'Frequently asked questions' })).toBeVisible({ timeout: 15_000 });
    const faqs = [
      'Is there a free trial?',
      'Can I switch plans?',
      'What happens when my plan expires?',
      'Do you offer sibling discounts?',
      'Can I get a refund?',
    ];
    for (const q of faqs) {
      await publicExpect(page.getByRole('button', { name: q })).toBeVisible();
    }
  });

  publicTest('clicking a FAQ question shows its answer', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });

    const faq = page.getByRole('button', { name: 'Is there a free trial?' });
    await publicExpect(faq).toHaveAttribute('aria-expanded', 'false', { timeout: 15_000 });
    const answer = page.getByText(/All plans come with a 7-day free trial/);
    await publicExpect(answer).toHaveCount(0);

    await faq.click();
    await publicExpect(faq).toHaveAttribute('aria-expanded', 'true');
    await publicExpect(answer).toBeVisible();
  });

  publicTest('page has no JS errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/pricing', { waitUntil: 'domcontentloaded' });
    await publicExpect(
      page.getByRole('heading', { name: /IPM prep for a fraction of coaching costs/i }),
    ).toBeVisible({ timeout: 15_000 });

    publicExpect(errors).toHaveLength(0);
  });
});
