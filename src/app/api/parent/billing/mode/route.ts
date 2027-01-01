import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { paymentsOn } from '@/lib/billing/paymentsMode';

export const dynamic = 'force-dynamic';

// GET /api/parent/billing/mode → { on: boolean }
//   Whether plans exist in this environment (PAYMENTS_PROVIDER, see
//   src/lib/billing/paymentsMode.ts), so the parent dashboard knows whether to
//   show "Your plan". Needs a parent session, not the grown-ups lock: it says
//   nothing about the family. With payments off (the default) it is always false.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({ on: paymentsOn() }, { headers: { 'Cache-Control': 'private, no-store' } });
}
