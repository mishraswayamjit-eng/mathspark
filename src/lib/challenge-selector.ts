'use client';

import { usageDayKey } from '@/lib/sharedUtils';

// ── Daily Challenge: the browser's side ──────────────────────────────────────
// Today's challenge comes from, and is finished through, /api/daily-challenge-data.
// The server marks the answers, pays the XP and owns the streak; the browser
// only remembers today's score so the "already done" screen can show it.

export interface ChallengeQuestion {
  questionNumber: number;
  sourceId: string;
  questionText: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
  hints: string[];
  stepByStep: Array<{ step: number; text: string; latex?: string }>;
  topicBucket: string;
  // Sent for the grades built from the question bank (src/lib/dailyBank.ts):
  questionLatex?: string;
  difficulty?: string;
  /** The figure the question needs and its step pictures, as practice serves them. */
  visual?: import('@/lib/figures/types').ServedVisual;
  speech?: import('@/types').QuestionSpeech;
  voiceSigs?: Record<string, string>;
  /** The note for each choice (bank grades); shown after a miss only through kindNote's gate. */
  misconceptions?: Partial<Record<'A' | 'B' | 'C' | 'D', string>>;
}

export interface DailyChallenge {
  challengeId: string;
  grade: number;
  day: number;
  questionsCount: number;
  estimatedMinutes: number;
  questions: ChallengeQuestion[];
  answerKey: Record<string, string>;
  funFact: string;
}

export interface DailyChallengeData {
  meta: {
    questionsPerChallenge: number;
    monthlyThemes: Record<string, string>;
    streakMechanics: {
      milestones: Record<string, string>;
    };
  };
  challenges: Record<string, DailyChallenge[]>;
}

/** Response shape from GET /api/daily-challenge-data */
export interface TodaysChallengeResponse {
  meta: DailyChallengeData['meta'];
  challenge: DailyChallenge;
  dayOfYear: number;
  index: number;
  /** The signed-in child's grade (the server picks the challenge for it). */
  grade: number;
  /** Days practised in a row: the same streak Home shows. */
  streak: number;
  /** True when today's challenge has already been finished (on any device). */
  completedToday: boolean;
}

export type TodaysChallengeLoad =
  | { kind: 'ok'; data: TodaysChallengeResponse }
  /** This grade has no challenges. */
  | { kind: 'none'; grade: number | null }
  /** Today's challenge cannot be served (too few of its questions are available): come back tomorrow. */
  | { kind: 'rest' }
  /** Not signed in, offline, or the server could not answer. */
  | { kind: 'unavailable' };

/** Fetch today's challenge for the signed-in child. */
export async function loadTodaysChallenge(): Promise<TodaysChallengeLoad> {
  try {
    const res = await fetch('/api/daily-challenge-data', { cache: 'no-store' });
    if (res.status === 404) {
      let grade: number | null = null;
      let rest = false;
      try {
        const body = await res.json();
        if (body && typeof body.grade === 'number') grade = body.grade;
        rest = !!body && body.reason === 'rest';
      } catch { /* no body: grade stays unknown */ }
      return rest ? { kind: 'rest' } : { kind: 'none', grade };
    }
    if (!res.ok) return { kind: 'unavailable' };
    return { kind: 'ok', data: (await res.json()) as TodaysChallengeResponse };
  } catch {
    return { kind: 'unavailable' };
  }
}

/** What the server says about a finished challenge. */
export interface ChallengeOutcome {
  score: number;
  total: number;
  /** One entry per question, in order. */
  results: boolean[];
  /** XP paid for this finish (0 when it was already finished today, or the day's XP is used up). */
  xpAwarded: number;
  alreadyCompleted: boolean;
  streak: number;
}

export type ChallengeSubmit =
  | { kind: 'ok'; outcome: ChallengeOutcome }
  /** The day changed while playing: this is no longer today's challenge. */
  | { kind: 'stale' }
  | { kind: 'unavailable' };

/** Send the child's answers (one letter per question, in order) to be marked. */
export async function submitDailyChallenge(challengeId: string, answers: string[]): Promise<ChallengeSubmit> {
  try {
    const res = await fetch('/api/daily-challenge-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId, answers }),
    });
    if (res.status === 409) return { kind: 'stale' };
    if (!res.ok) return { kind: 'unavailable' };
    const body = (await res.json()) as Partial<ChallengeOutcome>;
    if (typeof body.score !== 'number' || typeof body.total !== 'number' || !Array.isArray(body.results)) {
      return { kind: 'unavailable' };
    }
    return {
      kind: 'ok',
      outcome: {
        score: body.score,
        total: body.total,
        results: body.results.map((r) => r === true),
        xpAwarded: typeof body.xpAwarded === 'number' ? body.xpAwarded : 0,
        alreadyCompleted: body.alreadyCompleted === true,
        streak: typeof body.streak === 'number' ? body.streak : 0,
      },
    };
  } catch {
    return { kind: 'unavailable' };
  }
}

export function getCurrentMonthTheme(meta: DailyChallengeData['meta']): string {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const month = monthNames[new Date().getMonth()];
  return meta.monthlyThemes[month] ?? '';
}

const LAST_CHALLENGE_KEY = 'mathspark_last_challenge';

/** Today's score, kept on this device for the "already done" screen only. */
export interface ChallengeResult {
  date: string;
  grade: number;
  challengeId: string;
  score: number;
  total: number;
}

export function saveChallengeResult(result: ChallengeResult) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LAST_CHALLENGE_KEY, JSON.stringify(result));
  } catch { /* graceful */ }
}

export function getTodaysChallengeResult(): ChallengeResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LAST_CHALLENGE_KEY);
    if (!raw) return null;
    const result = JSON.parse(raw) as ChallengeResult;
    const today = usageDayKey().toISOString().slice(0, 10); // the India-time date
    if (result.date === today) return result;
    return null;
  } catch {
    return null;
  }
}
