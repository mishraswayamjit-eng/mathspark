import { NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';
import { usageDayKey } from '@/lib/sharedUtils';

export const dynamic = 'force-dynamic';

// Cache the parsed JSON in memory (survives across requests in the same serverless instance)
let cached: Record<string, unknown> | null = null;

function loadData() {
  if (cached) return cached;
  const filePath = path.join(process.cwd(), 'data', 'daily-challenges.json');
  if (!fs.existsSync(filePath)) return null;
  cached = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  return cached;
}

const DAY_MS = 86_400_000;

/** Day of the year (1 January = 1) of today's India-time date, so the challenge changes at midnight in India. */
function getDayOfYear(): number {
  const indiaDate = usageDayKey(new Date()); // that date at 00:00 UTC
  const start = Date.UTC(indiaDate.getUTCFullYear(), 0, 0);
  return Math.round((indiaDate.getTime() - start) / DAY_MS);
}

// GET /api/daily-challenge-data?grade=6
// Returns only today's challenge for the given grade (small payload)
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const grade = searchParams.get('grade') || '6';

  const data = loadData() as {
    meta: Record<string, unknown>;
    challenges: Record<string, unknown[]>;
  } | null;

  if (!data) {
    return NextResponse.json({ error: 'Daily challenges not found' }, { status: 404 });
  }

  const challenges = data.challenges?.[grade];
  if (!challenges || challenges.length === 0) {
    return NextResponse.json({ error: `No challenges for grade ${grade}` }, { status: 404 });
  }

  const dayOfYear = getDayOfYear();
  const index = (dayOfYear - 1) % challenges.length;
  const todaysChallenge = challenges[index];

  return NextResponse.json({
    meta: data.meta,
    challenge: todaysChallenge,
    dayOfYear,
    index,
  });
}
