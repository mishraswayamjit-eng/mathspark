import { NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';
import { prisma } from '@/lib/db';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { creditCappedXP, ensureCurrentWeekLeague } from '@/lib/leaderboard';
import { loadStreakDays } from '@/lib/student/streakData';
import { usageDayKey } from '@/lib/sharedUtils';
import { logError } from '@/lib/logger';
import {
  DAILY_CHALLENGE_KIND,
  challengeIndexForDay,
  dailyChallengeRawXP,
  dailyChallengeRefId,
  gradeDailyChallenge,
  indiaDayOfYear,
} from '@/lib/dailyChallenge';
import { isBankDailyGrade, DAILY_QUESTIONS } from '@/lib/dailyPlan';
import { bankAnswerKey, loadBankDaily, toChallengeQuestions } from '@/lib/dailyBank';
import { loadLookupSoon } from '@/lib/figures/lazyLookup';
import { storedChallengeWithoutHeldBack } from '@/lib/heldBack';

export const dynamic = 'force-dynamic';

// Per-child data: never stored by the browser or any shared cache.
const NO_STORE = { 'Cache-Control': 'private, no-store' };
const MAX_CHALLENGE_ID_CHARS = 40;
const MAX_ANSWERS = 20;

interface StoredQuestion {
  correctAnswer: string;
  [key: string]: unknown;
}
interface StoredChallenge {
  challengeId: string;
  questions: StoredQuestion[];
  [key: string]: unknown;
}
interface StoredData {
  meta: Record<string, unknown>;
  challenges: Record<string, StoredChallenge[]>;
}

// Grades 3, 4 and 5 are built from the question bank (src/lib/dailyBank.ts): ids
// only, every question read from the database. The other grades still play the
// stored copies in data/daily-challenges.json (unchanged for now).
//
// Cache the parsed JSON in memory (survives across requests in the same serverless instance)
let cached: StoredData | null = null;

function loadData(): StoredData | null {
  if (cached) return cached;
  const filePath = path.join(process.cwd(), 'data', 'daily-challenges.json');
  if (!fs.existsSync(filePath)) return null;
  cached = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as StoredData;
  return cached;
}

interface Todays {
  meta: Record<string, unknown>;
  challenge: StoredChallenge;
  dayOfYear: number;
  index: number;
}

/** Today's (India-time) stored challenge for a grade, or null when that grade has none. */
function todaysStoredChallenge(grade: number, now: Date): Todays | null {
  const data = loadData();
  if (!data || !data.challenges) return null;
  const list = data.challenges[String(grade)];
  if (!list || list.length === 0) return null;
  const dayOfYear = indiaDayOfYear(now);
  const index = challengeIndexForDay(dayOfYear, list.length);
  const stored = list[index];
  if (!stored || !Array.isArray(stored.questions)) return null;
  // Questions the bank holds back (src/lib/heldBack.ts) are taken out of the stored copy.
  const challenge = storedChallengeWithoutHeldBack(stored);
  if (challenge.questions.length === 0) return null;
  return { meta: data.meta, challenge, dayOfYear, index };
}

function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && (err as { code?: unknown }).code === 'P2002';
}

// GET /api/daily-challenge-data
// Today's challenge for the signed-in child's own grade (small payload), with
// the child's streak (the same one Home shows) and whether today's challenge
// has already been finished.
// Reply: { meta, challenge, dayOfYear, index, grade, streak, completedToday }
export async function GET() {
  const studentId = await getAuthenticatedStudentId();
  if (!studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
  }

  try {
    const now = new Date();
    const [student, done, streak] = await Promise.all([
      prisma.student.findUnique({ where: { id: studentId }, select: { grade: true } }),
      prisma.contentView.findUnique({
        where: {
          studentId_kind_refId: { studentId, kind: DAILY_CHALLENGE_KIND, refId: dailyChallengeRefId(now) },
        },
        select: { id: true },
      }),
      loadStreakDays(studentId, now),
    ]);
    if (!student) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404, headers: NO_STORE });
    }

    if (isBankDailyGrade(student.grade)) {
      const [bank, lookup] = await Promise.all([loadBankDaily(student.grade, now), loadLookupSoon()]);
      if (!bank || bank.kind === 'rest') {
        // Too few of today's questions can be served: nothing is shown or marked.
        return NextResponse.json(
          { error: 'Today\u2019s challenge is resting. Come back tomorrow!', reason: 'rest', grade: student.grade, streak },
          { status: 404, headers: NO_STORE },
        );
      }
      const questions = toChallengeQuestions(bank.rows, lookup.withVisual);
      const answerKey: Record<string, string> = {};
      for (let i = 0; i < bank.rows.length; i++) answerKey[String(i + 1)] = bank.rows[i].correctAnswer;
      const meta = loadData()?.meta ?? {};
      return NextResponse.json(
        {
          meta,
          challenge: {
            challengeId: bank.challengeId,
            grade: student.grade,
            day: bank.dayOfYear,
            questionsCount: questions.length,
            estimatedMinutes: Math.max(1, Math.ceil((questions.length * 3) / DAILY_QUESTIONS)),
            questions,
            answerKey,
            funFact: '',
          },
          dayOfYear: bank.dayOfYear,
          index: bank.dayOfYear - 1,
          grade: student.grade,
          streak,
          completedToday: done !== null,
        },
        { headers: NO_STORE },
      );
    }

    const todays = todaysStoredChallenge(student.grade, now);
    if (!todays) {
      return NextResponse.json(
        { error: `No challenges for grade ${student.grade}`, grade: student.grade, streak },
        { status: 404, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        meta: todays.meta,
        challenge: todays.challenge,
        dayOfYear: todays.dayOfYear,
        index: todays.index,
        grade: student.grade,
        streak,
        completedToday: done !== null,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    logError('[daily-challenge GET]', err);
    return NextResponse.json({ error: 'Could not load the daily challenge' }, { status: 500, headers: NO_STORE });
  }
}

// POST /api/daily-challenge-data
// Body: { challengeId: string, answers: string[] }   one letter A-D per question, in order
//
// Finishes today's challenge. The answers are marked HERE against the answer
// key: for Grades 3, 4 and 5 the database's key for today's questions, read again
// now; for the other grades the stored key (the score the browser worked out is
// never asked for), and the XP
// is paid through the daily cap, at most once per child per India-time day: the
// `ContentView` row written below is the record, and its unique key refuses a
// second one. That row also makes today count for the streak.
//
// Reply: { score, total, results, xpAwarded, alreadyCompleted, streak }
//   409 { error, reason: 'stale' } when `challengeId` is not today's challenge
//   (the day changed while the child was playing, or today's questions changed
//   since they were shown): nothing is recorded.
export async function POST(req: Request) {
  const studentId = await getAuthenticatedStudentId();
  if (!studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
  }
  if (!checkRateLimit(`daily-challenge:${studentId}`, 10, 60_000)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: NO_STORE });
  }

  try {
    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return NextResponse.json({ error: 'Request body must be JSON' }, { status: 400, headers: NO_STORE });
    }
    const body = validateBody<{ challengeId: string; answers: unknown[] }>(raw, {
      challengeId: 'string',
      answers: 'array',
    });
    if (!body.challengeId || body.challengeId.length > MAX_CHALLENGE_ID_CHARS) {
      return NextResponse.json({ error: 'Invalid challengeId' }, { status: 400, headers: NO_STORE });
    }
    if (body.answers.length > MAX_ANSWERS) {
      return NextResponse.json({ error: 'Invalid answers' }, { status: 400, headers: NO_STORE });
    }

    const now = new Date();
    const today = usageDayKey(now);
    const refId = dailyChallengeRefId(now);

    const student = await prisma.student.findUnique({ where: { id: studentId }, select: { grade: true } });
    if (!student) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404, headers: NO_STORE });
    }

    const staleReply = () => NextResponse.json(
      { error: 'A fresh challenge is ready for you. Let\u2019s play today\u2019s one!', reason: 'stale' },
      { status: 409, headers: NO_STORE },
    );

    let key: ReadonlyArray<{ correctAnswer: string }>;
    if (isBankDailyGrade(student.grade)) {
      // Today's questions read again from the database: the key is the database's.
      const bank = await loadBankDaily(student.grade, now);
      if (!bank || bank.kind === 'rest' || bank.challengeId !== body.challengeId) return staleReply();
      key = bankAnswerKey(bank.rows);
    } else {
      const todays = todaysStoredChallenge(student.grade, now);
      if (!todays) {
        return NextResponse.json({ error: `No challenges for grade ${student.grade}` }, { status: 404, headers: NO_STORE });
      }
      if (todays.challenge.challengeId !== body.challengeId) return staleReply();
      key = todays.challenge.questions;
    }

    // Server-side marking: the child's letters against the key.
    const mark = gradeDailyChallenge(key, body.answers);
    if (!mark) {
      return NextResponse.json({ error: 'Invalid answers' }, { status: 400, headers: NO_STORE });
    }
    const rawXP = dailyChallengeRawXP(mark.score);

    // Resolved before the transaction: it does its own writes (see /api/attempts).
    const membership = rawXP > 0
      ? await ensureCurrentWeekLeague(studentId).catch((err) => {
          logError('[daily-challenge] ensureCurrentWeekLeague failed:', err);
          return null;
        })
      : null;

    let xpAwarded = 0;
    let alreadyCompleted = false;
    try {
      const paid = await prisma.$transaction(async (tx) => {
        // Lock this child's daily-log row: two finishes sent at once are handled
        // one after the other, and the XP cap cannot be overshot.
        await tx.usageLog.upsert({
          where:  { studentId_date: { studentId, date: today } },
          update: { xpEarned: { increment: 0 } },
          create: { studentId, date: today },
        });

        const existing = await tx.contentView.findUnique({
          where:  { studentId_kind_refId: { studentId, kind: DAILY_CHALLENGE_KIND, refId } },
          select: { id: true },
        });
        if (existing) return null;

        await tx.contentView.create({
          data: { studentId, kind: DAILY_CHALLENGE_KIND, refId, startedAt: now, completedAt: now },
        });
        return creditCappedXP(tx, studentId, membership ? membership.id : null, rawXP, today);
      });
      if (paid === null) alreadyCompleted = true;
      else xpAwarded = paid;
    } catch (err) {
      // The unique key refused a second row for today: already finished and paid.
      if (!isUniqueViolation(err)) throw err;
      alreadyCompleted = true;
    }

    const streak = await loadStreakDays(studentId, now);

    return NextResponse.json(
      {
        score: mark.score,
        total: mark.total,
        results: mark.results,
        xpAwarded,
        alreadyCompleted,
        streak,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400, headers: NO_STORE });
    }
    logError('[daily-challenge POST]', err);
    return NextResponse.json({ error: 'Could not finish the daily challenge' }, { status: 500, headers: NO_STORE });
  }
}
