import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * POST /api/reports/send: retired.
 *
 * It emailed a child's progress to whatever parent address was stored on the
 * profile, with no check that the address had been verified, and nothing in
 * the app called it. It now always answers 410 and sends nothing.
 *
 * The file stays only because vercel.json still lists this path under
 * `functions` (Vercel fails the build when a listed function is missing).
 * Delete this file together with that vercel.json line.
 */
export async function POST() {
  return NextResponse.json({ error: 'This report is no longer sent from here.' }, { status: 410 });
}
