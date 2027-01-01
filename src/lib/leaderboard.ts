import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getDisplayName, usageDayKey } from '@/lib/sharedUtils';
import type { LeagueTierName, LeagueMember } from '@/types';

// ── Tier metadata ─────────────────────────────────────────────────────────────

export const TIER_NAMES: Record<number, LeagueTierName> = {
  1: 'Bronze',
  2: 'Silver',
  3: 'Gold',
  4: 'Diamond',
  5: 'Champion',
};

const MAX_LEAGUE_SIZE = 25;

// A league smaller than this has nobody moved up or down: with two or three
// children "the top 20%" or "the bottom 20%" would be whoever happened to come
// first or last.
const MIN_LEAGUE_SIZE_FOR_MOVES = 5;

/**
 * How many members at the bottom of a league move down a tier at week-end.
 * Zero in a small league and in the lowest tier (there is nowhere to go down to).
 * Shared by the weekly cron and the routes that draw the "zone" on the list.
 */
export function leagueDemoteCount(total: number, tier: number): number {
  if (total < MIN_LEAGUE_SIZE_FOR_MOVES || tier <= 1) return 0;
  return Math.max(1, Math.floor(total * 0.2));
}

/**
 * How many places at the top of a league move up a tier at week-end (the most;
 * a member there with no XP for the week still does not move up). Zero in a
 * small league and in the top tier (there is nowhere to go up to).
 * Shared by the weekly cron and the routes that draw the "zone" on the list.
 */
export function leaguePromoteCount(total: number, tier: number): number {
  if (total < MIN_LEAGUE_SIZE_FOR_MOVES || tier >= 5) return 0;
  return Math.max(1, Math.floor(total * 0.2));
}

export interface LeagueMoveInput {
  weeklyXP:    number;
  currentTier: number;
}

export interface LeagueMove {
  rank:     number;
  promoted: boolean;
  demoted:  boolean;
  newTier:  number;
}

/**
 * The week-end result for each member of one league, in the order given (which
 * must be weeklyXP, highest first; position = rank).
 *  - Up: a place in the top `leaguePromoteCount` AND some XP earned this week.
 *  - Down: a place in the bottom `leagueDemoteCount`, never together with up.
 *  - The new tier stays between 1 and 5.
 */
export function computeLeagueMoves(
  members: ReadonlyArray<LeagueMoveInput>,
  tier:    number,
): LeagueMove[] {
  const total        = members.length;
  const promoteCount = leaguePromoteCount(total, tier);
  const demoteCount  = leagueDemoteCount(total, tier);
  return members.map((m, idx) => {
    const rank      = idx + 1;
    const promoted  = rank <= promoteCount && m.weeklyXP > 0;
    const demoted   = !promoted && rank > total - demoteCount;
    const tierDelta = promoted ? 1 : demoted ? -1 : 0;
    const newTier   = Math.min(5, Math.max(1, (m.currentTier || 1) + tierDelta));
    return { rank, promoted, demoted, newTier };
  });
}

// ── Daily XP cap ──────────────────────────────────────────────────────────────

/** The most XP a child can earn in one India-time day, practice and flashcards together. */
export const DAILY_XP_CAP = 500;

/**
 * Credit up to `rawXP` inside the caller's transaction: what is left of the
 * day's cap goes onto the daily log, the current league week (when there is a
 * membership) and the lifetime total, all together. Returns the XP credited.
 *
 * The caller must already have written this student's UsageLog row for
 * `dayKey` (an upsert) earlier in the same transaction: that write locks the
 * row, so two requests from one child are credited one after the other and the
 * cap cannot be overshot by answering twice at once.
 */
export async function creditCappedXP(
  tx:           Prisma.TransactionClient,
  studentId:    string,
  membershipId: string | null,
  rawXP:        number,
  dayKey:       Date,
): Promise<number> {
  if (!(rawXP > 0)) return 0;
  const log = await tx.usageLog.findUnique({
    where:  { studentId_date: { studentId, date: dayKey } },
    select: { xpEarned: true },
  });
  const xpToday  = log?.xpEarned ?? 0;
  const xpActual = Math.min(Math.round(rawXP), Math.max(0, DAILY_XP_CAP - xpToday));
  if (xpActual <= 0) return 0;

  await tx.usageLog.update({
    where: { studentId_date: { studentId, date: dayKey } },
    data:  { xpEarned: { increment: xpActual } },
  });
  if (membershipId) {
    await tx.leagueMembership.update({
      where: { id: membershipId },
      data:  { weeklyXP: { increment: xpActual } },
    });
  }
  await tx.student.update({
    where: { id: studentId },
    data:  { totalLifetimeXP: { increment: xpActual } },
  });
  return xpActual;
}

// ── Week bounds (IST-aware) ────────────────────────────────────────────────────
// IST = UTC+5:30 (330 minutes ahead)
// Week runs Monday 00:00 IST → Sunday 23:59:59 IST
// In UTC: Monday ~18:30 previous day → Sunday ~18:29:59

export function getWeekBounds(): { weekStart: Date; weekEnd: Date } {
  const now = new Date();

  // Current day in IST
  const istOffsetMs = 330 * 60 * 1000;
  const nowIST      = new Date(now.getTime() + istOffsetMs);

  // Day of week in IST (0 = Sunday, 1 = Monday … 6 = Saturday)
  const dayOfWeekIST = nowIST.getUTCDay(); // 0–6

  // Days since Monday in IST (Monday = 0, Tuesday = 1, … Sunday = 6)
  const daysSinceMonday = dayOfWeekIST === 0 ? 6 : dayOfWeekIST - 1;

  // Monday 00:00 IST
  const mondayIST = new Date(nowIST);
  mondayIST.setUTCDate(mondayIST.getUTCDate() - daysSinceMonday);
  mondayIST.setUTCHours(0, 0, 0, 0);

  // Sunday 23:59:59 IST = 6 days after Monday 00:00 IST + 23:59:59
  const sundayIST = new Date(mondayIST);
  sundayIST.setUTCDate(sundayIST.getUTCDate() + 6);
  sundayIST.setUTCHours(23, 59, 59, 999);

  // Convert back to UTC for DB storage
  const weekStart = new Date(mondayIST.getTime() - istOffsetMs);
  const weekEnd   = new Date(sundayIST.getTime() - istOffsetMs);

  return { weekStart, weekEnd };
}

// ── Ensure student has a league membership for the current week ───────────────

export async function ensureCurrentWeekLeague(studentId: string) {
  const { weekStart, weekEnd } = getWeekBounds();

  // Check for existing membership this week
  const existing = await prisma.leagueMembership.findFirst({
    where: {
      studentId,
      league: { weekStart },
    },
    include: { league: true },
  });

  if (existing) return existing;

  // Get student's current tier and grade
  const student = await prisma.student.findUnique({
    where:  { id: studentId },
    select: { currentLeagueTier: true, grade: true },
  });
  const tier  = student?.currentLeagueTier ?? 1;
  const grade = student?.grade ?? 4;
  const name  = TIER_NAMES[tier] ?? 'Bronze';

  // Join (or create) a league atomically. A transaction-scoped Postgres advisory
  // lock keyed on the tier/grade/week bucket serialises concurrent joins for that
  // bucket, so "find a league with spare room, else create one" and the
  // membership insert happen as one unit. This closes the MAX_LEAGUE_SIZE overflow
  // (two students racing into the same 24-member league → 26 members) AND the
  // same-student double-join (the in-lock re-check below returns the winner). The
  // lock auto-releases at commit/rollback and is only ever taken on a student's
  // first attempt of the week — every later attempt short-circuits on `existing`.
  try {
    return await prisma.$transaction(async (tx) => {
      const lockKey = `league:${tier}:${grade}:${weekStart.toISOString()}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

      // Re-check under the lock: a concurrent request for this student may have
      // created the membership while we waited for the lock.
      const already = await tx.leagueMembership.findFirst({
        where:   { studentId, league: { weekStart } },
        include: { league: true },
      });
      if (already) return already;

      const candidates = await tx.league.findMany({
        where:   { tier, grade, weekStart },
        include: { _count: { select: { members: true } } },
      });
      const target = candidates.find((l) => l._count.members < MAX_LEAGUE_SIZE);

      const leagueId = target
        ? target.id
        : (await tx.league.create({ data: { name, tier, grade, weekStart, weekEnd } })).id;

      return tx.leagueMembership.create({
        data:    { studentId, leagueId },
        include: { league: true },
      });
    });
  } catch (err) {
    // Ultimate backstop: the @@unique([studentId, leagueId]) constraint. If a
    // racer somehow still slipped through, return the winning membership rather
    // than letting the duplicate-key error drop this attempt's weekly XP.
    if (isUniqueViolation(err)) {
      const raced = await prisma.leagueMembership.findFirst({
        where:   { studentId, league: { weekStart } },
        include: { league: true },
      });
      if (raced) return raced;
    }
    throw err;
  }
}

// Narrow a thrown Prisma error to the unique-constraint (P2002) code without
// importing the Prisma namespace at the call site.
function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 'P2002'
  );
}

// ── Add XP to weekly league + lifetime total ──────────────────────────────────

/**
 * Credits XP earned outside a transaction of the caller's (mock tests,
 * lessons) through the same daily cap as practice and flashcards
 * (creditCappedXP). Returns the XP actually credited.
 */
export async function addWeeklyXP(studentId: string, xpAmount: number): Promise<number> {
  if (!(xpAmount > 0)) return 0;

  const membership = await ensureCurrentWeekLeague(studentId);

  const today = usageDayKey(); // the India-time day

  return prisma.$transaction(async (tx) => {
    // Writes (and so locks) today's log row first, as creditCappedXP requires.
    await tx.usageLog.upsert({
      where:  { studentId_date: { studentId, date: today } },
      update: { xpEarned: { increment: 0 } },
      create: { studentId, date: today },
    });
    return creditCappedXP(tx, studentId, membership.id, xpAmount, today);
  });
}

// ── Count correct attempts in the trailing 7 days ─────────────────────────────

export function weeklyCorrectCount(
  attempts: ReadonlyArray<{ isCorrect: boolean; createdAt: Date }>,
): number {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 7);
  return attempts.filter((a) => a.isCorrect && a.createdAt >= cutoff).length;
}

// ── Build ranked LeagueMember list for API responses ──────────────────────────
// Shared by the current-week and last-week leaderboard routes. Sorts by weeklyXP
// desc; falls back to positional rank when a stored rank isn't set (current week).

type RawLeagueMember = {
  studentId: string;
  weeklyXP:  number;
  promoted:  boolean;
  demoted:   boolean;
  rank?:     number | null;
  student:   { name: string; displayName: string | null; avatarColor: string };
};

export function buildLeagueMembers(
  members:   ReadonlyArray<RawLeagueMember>,
  studentId: string,
): LeagueMember[] {
  const sorted = [...members].sort((a, b) => b.weeklyXP - a.weeklyXP);
  return sorted.map((m, idx) => ({
    studentId:   m.studentId,
    displayName: getDisplayName(m.student.name, m.student.displayName),
    avatarColor: m.student.avatarColor,
    weeklyXP:    m.weeklyXP,
    rank:        m.rank ?? idx + 1,
    isMe:        m.studentId === studentId,
    promoted:    m.promoted,
    demoted:     m.demoted,
  }));
}

// ── Compute XP for a single attempt ───────────────────────────────────────────

export function computeXPForAttempt(
  isCorrect:       boolean,
  isBonusQuestion: boolean,
  timeTakenMs?:    number,
): number {
  if (!isCorrect)                                        return 0;
  // Anti-spam-tap. `undefined` means "no prior attempt to measure against"
  // (first attempt) → full credit, not a gate. A measured gap < 3s earns 0.
  if (timeTakenMs !== undefined && timeTakenMs < 3000)   return 0;
  if (isBonusQuestion)                                    return 10;
  return 20;
}

// ── Weekly cron: process league promotions / demotions + awards ───────────────

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Close last week's leagues: final ranks, moves up and down, and the weekly
 * awards. Safe to run more than once: each league is closed in one transaction
 * that first checks whether it has been closed already (see `closeLeague`), so
 * a second run (or two runs at once) skips it and moves nobody twice.
 */
export async function processWeeklyLeagues(): Promise<{ processed: number; skipped: number }> {
  const { weekStart: currentWeekStart } = getWeekBounds();
  const prevWeekStart = new Date(currentWeekStart.getTime() - WEEK_MS);

  const leagues = await prisma.league.findMany({
    where:  { weekStart: prevWeekStart },
    select: { id: true, tier: true },
  });

  let processed = 0;
  let skipped   = 0;
  for (let i = 0; i < leagues.length; i++) {
    const closed = await closeLeague(leagues[i].id, leagues[i].tier, prevWeekStart);
    if (closed) processed++;
    else skipped++;
  }

  return { processed, skipped };
}

/**
 * Close one league, all in one transaction. Returns false when there was
 * nothing to do (already closed, or no members).
 *
 * The "already closed" marker is the final `rank` on the memberships: it is
 * null all week and written only here, in the same transaction as the tier
 * moves and the awards, so a league with any rank set has been closed. A
 * transaction-scoped advisory lock per league makes an overlapping second run
 * wait for the first and then see its ranks.
 */
async function closeLeague(leagueId: string, tier: number, weekStart: Date): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const lockKey = `league-close:${leagueId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

    const alreadyRanked = await tx.leagueMembership.count({
      where: { leagueId, rank: { not: null } },
    });
    if (alreadyRanked > 0) return false;

    // A child a parent has removed is not ranked, moved or given an award.
    const members = await tx.leagueMembership.findMany({
      where:   { leagueId, student: { deletedAt: null } },
      orderBy: [{ weeklyXP: 'desc' }, { id: 'asc' }],
      include: { student: { select: { currentLeagueTier: true } } },
    });
    if (members.length === 0) return false;

    const moves = computeLeagueMoves(
      members.map((m) => ({ weeklyXP: m.weeklyXP, currentTier: m.student.currentLeagueTier ?? 1 })),
      tier,
    );

    for (let i = 0; i < members.length; i++) {
      const m    = members[i];
      const move = moves[i];
      await tx.leagueMembership.update({
        where: { id: m.id },
        data:  { rank: move.rank, promoted: move.promoted, demoted: move.demoted },
      });
      if (move.newTier !== (m.student.currentLeagueTier ?? 1)) {
        await tx.student.update({
          where: { id: m.studentId },
          data:  { currentLeagueTier: move.newTier },
        });
      }
    }

    const awards = await computeAwards(tx, weekStart, members);
    if (awards.length > 0) {
      await tx.weeklyAward.createMany({
        data:           awards.map((a) => ({ ...a, weekStart })),
        skipDuplicates: true,
      });
    }
    return true;
  }, { maxWait: 10_000, timeout: 30_000 });
}

/** Fastest a real answer is taken to be (quicker is a tap, not an answer). */
const FAST_ANSWER_MIN_MS = 3000;
/** A right answer given within this time of the one before counts as fast. */
const FAST_ANSWER_MAX_MS = 10_000;

/**
 * Fast right answers per child, from the server's own timestamps (never the
 * time the device reports): a right answer recorded 3 to 10 seconds after the
 * same child's previous answer. The first answer of a sitting has no answer
 * just before it and is not counted.
 */
export function fastAnswerCounts(
  attempts: ReadonlyArray<{ studentId: string; isCorrect: boolean; createdAt: Date }>,
): Record<string, number> {
  const sorted = attempts.slice().sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const lastAt: Record<string, number> = {};
  const counts: Record<string, number> = {};
  for (let i = 0; i < sorted.length; i++) {
    const a  = sorted[i];
    const at = a.createdAt.getTime();
    const before = lastAt[a.studentId];
    if (before !== undefined && a.isCorrect) {
      const gap = at - before;
      if (gap >= FAST_ANSWER_MIN_MS && gap < FAST_ANSWER_MAX_MS) {
        counts[a.studentId] = (counts[a.studentId] ?? 0) + 1;
      }
    }
    lastAt[a.studentId] = at;
  }
  return counts;
}

// ── Compute the weekly awards for a league ────────────────────────────────────

async function computeAwards(
  tx:         Prisma.TransactionClient,
  weekStart:  Date,
  members:    Array<{ studentId: string; weeklyXP: number }>,
): Promise<Array<{ studentId: string; awardType: string; value: string }>> {
  const weekEnd    = new Date(weekStart.getTime() + WEEK_MS - 1);
  const weekBefore = new Date(weekStart.getTime() - WEEK_MS);
  const memberIds  = members.map((m) => m.studentId);

  const [attempts, lastWeek] = await Promise.all([
    tx.attempt.findMany({
      where: {
        studentId:  { in: memberIds },
        createdAt:  { gte: weekStart, lte: weekEnd },
      },
      select: {
        studentId:   true,
        isCorrect:   true,
        createdAt:   true,
        question:    { select: { topicId: true, nodeId: true } },
      },
    }),
    // The same children's league XP the week before, for "most improved".
    tx.leagueMembership.findMany({
      where:  { studentId: { in: memberIds }, league: { weekStart: weekBefore } },
      select: { studentId: true, weeklyXP: true },
    }),
  ]);

  const awards: Array<{ studentId: string; awardType: string; value: string }> = [];

  // ── most_improved: the biggest rise in weekly XP over the week before ──────
  // Only a child who was in a league the week before can have improved on it.
  const xpWeekBefore: Record<string, number> = {};
  for (let i = 0; i < lastWeek.length; i++) {
    xpWeekBefore[lastWeek[i].studentId] = lastWeek[i].weeklyXP;
  }
  let improved: { studentId: string; gain: number } | null = null;
  for (let i = 0; i < members.length; i++) {
    const before = xpWeekBefore[members[i].studentId];
    if (before === undefined) continue;
    const gain = members[i].weeklyXP - before;
    if (gain > 0 && (!improved || gain > improved.gain)) {
      improved = { studentId: members[i].studentId, gain };
    }
  }
  if (improved) {
    awards.push({ studentId: improved.studentId, awardType: 'most_improved', value: `+${improved.gain} XP jump` });
  }

  // ── speed_demon: most fast right answers (server timestamps, min 5) ───────
  const speedEntries = Object.entries(fastAnswerCounts(attempts)).filter(([, v]) => v >= 5);
  if (speedEntries.length > 0) {
    const [sid, count] = speedEntries.sort((a, b) => b[1] - a[1])[0];
    awards.push({ studentId: sid, awardType: 'speed_demon', value: `${count} fast answers` });
  }

  // ── accuracy_king: highest accuracy, min 5 attempts, ≥ 90% ──────────────
  const accMap: Record<string, { correct: number; total: number }> = {};
  for (const a of attempts) {
    if (!accMap[a.studentId]) accMap[a.studentId] = { correct: 0, total: 0 };
    accMap[a.studentId].total++;
    if (a.isCorrect) accMap[a.studentId].correct++;
  }
  const accEntries = Object.entries(accMap)
    .filter(([, v]) => v.total >= 5 && v.correct / v.total >= 0.9)
    .map(([sid, v]) => ({ sid, pct: v.correct / v.total }))
    .sort((a, b) => b.pct - a.pct);
  if (accEntries.length > 0) {
    const { sid, pct } = accEntries[0];
    awards.push({ studentId: sid, awardType: 'accuracy_king', value: `${Math.round(pct * 100)}% accuracy` });
  }

  // ── explorer: most distinct topics attempted ──────────────────────────────
  const topicMap: Record<string, Set<string>> = {};
  for (const a of attempts) {
    if (!topicMap[a.studentId]) topicMap[a.studentId] = new Set();
    // Grades other than 4 keep every question under one database topic
    // ("grade5"), so count the topic-tree node when the question has one.
    topicMap[a.studentId].add(a.question.nodeId || a.question.topicId);
  }
  const topicEntries = Object.entries(topicMap)
    .map(([sid, s]) => ({ sid, count: s.size }))
    .sort((a, b) => b.count - a.count);
  if (topicEntries.length > 0 && topicEntries[0].count >= 2) {
    const { sid, count } = topicEntries[0];
    awards.push({ studentId: sid, awardType: 'explorer', value: `${count} topics` });
  }

  return awards;
}
