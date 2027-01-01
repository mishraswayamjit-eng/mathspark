/**
 * The payments setting (server only): `PAYMENTS_PROVIDER` in the Vercel
 * environment.
 *
 *   unset, empty or `none`  payments off (the default): every child gets
 *                           today's limits, adding a child works as today
 *   `test`                  the provider-free test mode of the design (section
 *                           5.7); refused in production, where it means off
 *   `razorpay`              the real provider (not built yet)
 *
 * Anything else means off, so a typing slip can never switch a paywall on.
 * No provider code exists yet: this only says which mode was asked for.
 */

export type PaymentsMode = 'off' | 'test' | 'razorpay';

export function readPaymentsMode(provider: string | undefined, vercelEnv: string | undefined): PaymentsMode {
  const value = (provider ?? '').trim().toLowerCase();
  if (value === 'razorpay') return 'razorpay';
  if (value === 'test') return vercelEnv === 'production' ? 'off' : 'test';
  return 'off';
}

export function paymentsMode(): PaymentsMode {
  return readPaymentsMode(process.env.PAYMENTS_PROVIDER, process.env.VERCEL_ENV);
}

export function paymentsOn(): boolean {
  return paymentsMode() !== 'off';
}
