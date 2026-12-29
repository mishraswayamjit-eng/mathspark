import { describe, expect, it } from 'vitest';
import {
  bandMoves, dueCutoff, reportIsDue, reportKind, reportRecipient, topicThatHelpsNext, weekNumbers,
  REPORT_MIN_GAP_MS,
} from './decide';
import { makeUnsubscribeToken, readUnsubscribeToken } from './unsubscribeToken';
import { isEmailSafeQuestion, istWeekday, pickProofPair, proofCandidates, type ProofAttempt } from './proof';
import { buildQuietWeekEmail, buildReportEmail } from '@/lib/emailReport';

const DAY = 24 * 60 * 60 * 1000;
// Sunday 27 Dec 2026, 6:00 pm in India.
const NOW = new Date('2026-12-27T12:30:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * DAY);

describe('who gets the weekly email', () => {
  const base = { weeklyReportOptOut: false, parentEmail: 'typed@example.com', parent: null };

  it('goes to the linked parent account, not the typed address', () => {
    expect(reportRecipient({ ...base, parent: { email: 'Account@Example.com', deletedAt: null } })).toBe('account@example.com');
  });

  it('falls back to the typed parent email when there is no parent account', () => {
    expect(reportRecipient(base)).toBe('typed@example.com');
  });

  it('sends nothing to a parent who unsubscribed', () => {
    expect(reportRecipient({ ...base, weeklyReportOptOut: true })).toBeNull();
    expect(reportRecipient({ ...base, weeklyReportOptOut: true, parent: { email: 'a@b.in', deletedAt: null } })).toBeNull();
  });

  it('sends nothing when the linked account was closed, even with a typed address', () => {
    expect(reportRecipient({ ...base, parent: { email: 'a@b.in', deletedAt: NOW } })).toBeNull();
  });

  it('sends nothing without a usable address', () => {
    expect(reportRecipient({ ...base, parentEmail: null })).toBeNull();
    expect(reportRecipient({ ...base, parentEmail: 'not-an-email' })).toBeNull();
    expect(reportRecipient({ ...base, parentEmail: '  ' })).toBeNull();
  });
});

describe('once a week', () => {
  it('is due when nothing was ever sent, or the last one was a week ago', () => {
    expect(reportIsDue(null, NOW)).toBe(true);
    expect(reportIsDue(daysAgo(7), NOW)).toBe(true);
    expect(reportIsDue(new Date(NOW.getTime() - REPORT_MIN_GAP_MS), NOW)).toBe(true);
  });

  it('is not due again in the same week (a second cron call sends nothing)', () => {
    expect(reportIsDue(NOW, NOW)).toBe(false);
    expect(reportIsDue(new Date(NOW.getTime() - 60_000), NOW)).toBe(false);
    expect(reportIsDue(daysAgo(5), NOW)).toBe(false);
  });

  it('agrees with the cutoff used in the database query', () => {
    const cutoff = dueCutoff(NOW);
    expect(reportIsDue(new Date(cutoff.getTime() - 1), NOW)).toBe(true);
    expect(reportIsDue(new Date(cutoff.getTime() + 1), NOW)).toBe(false);
  });

  it('sends the report after a week with practice', () => {
    expect(reportKind({ now: NOW, lastReportSentAt: daysAgo(7), attemptTimes: [daysAgo(2)] })).toBe('weekly');
  });

  it('sends one kind note after the first quiet week, then nothing', () => {
    // Practised last week, not this week.
    expect(reportKind({ now: NOW, lastReportSentAt: daysAgo(7), attemptTimes: [daysAgo(9)] })).toBe('quiet');
    // A week later: still quiet, and the week before was quiet too.
    const later = new Date(NOW.getTime() + 7 * DAY);
    expect(reportKind({ now: later, lastReportSentAt: NOW, attemptTimes: [daysAgo(9)] })).toBe('none');
  });

  it('sends nothing to a child who never practised, or already had this week\'s email', () => {
    expect(reportKind({ now: NOW, lastReportSentAt: null, attemptTimes: [] })).toBe('none');
    expect(reportKind({ now: NOW, lastReportSentAt: daysAgo(1), attemptTimes: [daysAgo(2)] })).toBe('none');
  });
});

describe('unsubscribe token', () => {
  const SECRET = 'test-secret-value';

  it('round-trips the child id', () => {
    const token = makeUnsubscribeToken('cm4abc123', SECRET);
    expect(token).toBeTruthy();
    expect(readUnsubscribeToken(token, SECRET)).toBe('cm4abc123');
  });

  it('cannot be reused for another child', () => {
    const token = makeUnsubscribeToken('cm4abc123', SECRET) as string;
    const forged = `cm4other99${token.slice(token.indexOf('.'))}`;
    expect(readUnsubscribeToken(forged, SECRET)).toBeNull();
  });

  it('is refused when tampered with, signed with another secret, or malformed', () => {
    const token = makeUnsubscribeToken('cm4abc123', SECRET) as string;
    expect(readUnsubscribeToken(`${token}x`, SECRET)).toBeNull();
    expect(readUnsubscribeToken(token.slice(0, -1), SECRET)).toBeNull();
    expect(readUnsubscribeToken(token, 'another-secret')).toBeNull();
    expect(readUnsubscribeToken('cm4abc123', SECRET)).toBeNull();
    expect(readUnsubscribeToken('.abc', SECRET)).toBeNull();
    expect(readUnsubscribeToken('', SECRET)).toBeNull();
    expect(readUnsubscribeToken(null, SECRET)).toBeNull();
    expect(readUnsubscribeToken('x'.repeat(500), SECRET)).toBeNull();
  });

  it('is not made or read without a secret', () => {
    expect(makeUnsubscribeToken('cm4abc123', '')).toBeNull();
    expect(readUnsubscribeToken('cm4abc123.sig', '')).toBeNull();
  });

  it('holds only the child id and a signature', () => {
    const token = makeUnsubscribeToken('cm4abc123', SECRET) as string;
    expect(token.split('.')).toHaveLength(2);
    expect(token).not.toContain(SECRET);
  });
});

describe('the numbers in the report', () => {
  it('counts answers, right answers and India-time days of the last 7 days only', () => {
    const n = weekNumbers([
      { topicId: 'ch11', isCorrect: true, createdAt: daysAgo(1) },
      { topicId: 'ch11', isCorrect: false, createdAt: daysAgo(1) },
      { topicId: 'ch06', isCorrect: true, createdAt: daysAgo(3) },
      { topicId: 'ch06', isCorrect: true, createdAt: daysAgo(10) }, // too old
    ], NOW);
    expect(n.questionsAnswered).toBe(3);
    expect(n.questionsCorrect).toBe(2);
    expect(n.daysPractised).toBe(2);
    expect(n.topics).toEqual([
      { topicId: 'ch11', answered: 2, correct: 1 },
      { topicId: 'ch06', answered: 1, correct: 1 },
    ]);
  });

  it('splits days at midnight in India, not UTC', () => {
    const n = weekNumbers([
      // 11:00 pm and 11:50 pm IST on the same day (17:30 and 18:20 UTC)...
      { topicId: 't', isCorrect: true, createdAt: new Date('2026-12-25T17:30:00Z') },
      { topicId: 't', isCorrect: true, createdAt: new Date('2026-12-25T18:20:00Z') },
      // ...and 12:10 am IST the next day (18:40 UTC, still the 25th in UTC).
      { topicId: 't', isCorrect: true, createdAt: new Date('2026-12-25T18:40:00Z') },
    ], NOW);
    expect(n.daysPractised).toBe(2);
  });

  it('finds topics that moved up a band this week', () => {
    // Before the week: 4 of 10 (40%, "Keep practising"). Now: 12 of 18 (67%, "Getting there").
    const moves = bandMoves(
      [{ topicId: 'ch11', attempted: 18, correct: 12 }],
      [{ topicId: 'ch11', answered: 8, correct: 8 }],
    );
    expect(moves).toEqual([{ topicId: 'ch11', from: 'Keep practising', to: 'Getting there' }]);
  });

  it('does not call it a move without enough history, when the band is the same, or when it went down', () => {
    // Only 2 answers before this week.
    expect(bandMoves([{ topicId: 'a', attempted: 10, correct: 9 }], [{ topicId: 'a', answered: 8, correct: 8 }])).toEqual([]);
    // 60% before, 62% now: same band.
    expect(bandMoves([{ topicId: 'a', attempted: 13, correct: 8 }], [{ topicId: 'a', answered: 3, correct: 2 }])).toEqual([]);
    // 90% before, 60% now: went down, so nothing is said.
    expect(bandMoves([{ topicId: 'a', attempted: 20, correct: 12 }], [{ topicId: 'a', answered: 10, correct: 3 }])).toEqual([]);
    // Not practised this week.
    expect(bandMoves([{ topicId: 'a', attempted: 20, correct: 12 }], [])).toEqual([]);
    // Totals that do not add up are left out.
    expect(bandMoves([{ topicId: 'a', attempted: 6, correct: 1 }], [{ topicId: 'a', answered: 1, correct: 5 }])).toEqual([]);
  });

  it('picks the one topic that a little more practice helps most', () => {
    expect(topicThatHelpsNext([
      { topicId: 'a', answered: 10, correct: 9 },
      { topicId: 'b', answered: 6, correct: 3 },
      { topicId: 'c', answered: 2, correct: 0 }, // too few answers to say
    ])).toBe('b');
    expect(topicThatHelpsNext([{ topicId: 'a', answered: 10, correct: 9 }])).toBeNull();
    expect(topicThatHelpsNext([])).toBeNull();
  });
});

describe('proof of learning pair', () => {
  const at = (iso: string) => new Date(iso);
  const attempt = (over: Partial<ProofAttempt>): ProofAttempt => ({
    questionId: 'q', topicId: 'ch11', questionText: 'What is 0.5 + 0.25?', emailSafe: true,
    isCorrect: true, hintUsed: 0, createdAt: at('2026-12-21T10:00:00Z'), ...over,
  });
  // Monday 21 Dec: missed q1. Friday 25 Dec: solved q2, same topic.
  const miss = attempt({ questionId: 'q1', questionText: 'What is 0.7 + 0.45?', isCorrect: false });
  const solve = attempt({ questionId: 'q2', questionText: 'What is 0.6 + 0.38?', createdAt: at('2026-12-25T10:00:00Z') });

  it('pairs a miss with a later first-try solve on the same topic', () => {
    const pairs = proofCandidates([solve, miss]);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].topicId).toBe('ch11');
    expect(pairs[0].missed).toMatchObject({ questionId: 'q1', questionText: 'What is 0.7 + 0.45?', day: 'Monday' });
    expect(pairs[0].solved).toMatchObject({ questionId: 'q2', questionText: 'What is 0.6 + 0.38?', day: 'Friday' });
    expect(pickProofPair(pairs, new Set())).toEqual(pairs[0]);
  });

  it('needs a different question, a different topic does not count', () => {
    // Getting the SAME question right later is not the pair.
    expect(proofCandidates([miss, attempt({ questionId: 'q1', createdAt: at('2026-12-25T10:00:00Z') })])).toEqual([]);
    expect(proofCandidates([miss, { ...solve, topicId: 'ch06' }])).toEqual([]);
  });

  it('needs the solve to be right, with no hints, on a later day', () => {
    expect(proofCandidates([miss, { ...solve, isCorrect: false }])).toEqual([]);
    expect(proofCandidates([miss, { ...solve, hintUsed: 1 }])).toEqual([]);
    expect(proofCandidates([miss, { ...solve, createdAt: at('2026-12-21T12:00:00Z') }])).toEqual([]);
    expect(proofCandidates([{ ...miss, createdAt: at('2026-12-26T10:00:00Z') }, solve])).toEqual([]);
  });

  it('only counts the first try at a question', () => {
    // q2 was missed on Tuesday and got right on Friday: Friday is a second try.
    const earlierTry = attempt({ questionId: 'q2', isCorrect: false, emailSafe: false, createdAt: at('2026-12-22T10:00:00Z') });
    expect(proofCandidates([miss, earlierTry, solve])).toEqual([]);
  });

  it('passes over a solve of a question the child had tried before this week', () => {
    const other = attempt({ questionId: 'q3', questionText: 'What is 1.2 + 0.9?', createdAt: at('2026-12-24T10:00:00Z') });
    const pairs = proofCandidates([miss, solve, other]);
    expect(pairs.map((p) => p.solved.questionId)).toEqual(['q2', 'q3']); // most recent solve first
    expect(pickProofPair(pairs, new Set(['q2']))?.solved.questionId).toBe('q3');
    expect(pickProofPair(pairs, new Set(['q2', 'q3']))).toBeNull();
    expect(pickProofPair([], new Set())).toBeNull();
  });

  it('never shows a question that cannot stand alone in an email', () => {
    expect(proofCandidates([{ ...miss, emailSafe: false }, solve])).toEqual([]);
    expect(proofCandidates([miss, { ...solve, emailSafe: false }])).toEqual([]);
  });

  it('gives the same answer whatever order the rows arrive in', () => {
    const rows = [
      miss, solve,
      attempt({ questionId: 'q7', topicId: 'ch06', isCorrect: false, createdAt: at('2026-12-22T09:00:00Z') }),
      attempt({ questionId: 'q8', topicId: 'ch06', createdAt: at('2026-12-25T10:00:00Z') }),
    ];
    const a = proofCandidates(rows);
    const b = proofCandidates([...rows].reverse());
    expect(a).toEqual(b);
    // Same solve time: the tie goes to the topic id.
    expect(a.map((p) => p.topicId)).toEqual(['ch06', 'ch11']);
  });

  it('names the weekday in India', () => {
    // 20:00 UTC on Monday is 1:30 am on Tuesday in India.
    expect(istWeekday(at('2026-12-21T20:00:00Z'))).toBe('Tuesday');
    expect(istWeekday(at('2026-12-21T10:00:00Z'))).toBe('Monday');
  });

  it('knows which question texts are safe to show', () => {
    expect(isEmailSafeQuestion({ questionText: 'What is 0.5 + 0.25?' })).toBe(true);
    expect(isEmailSafeQuestion({ questionText: 'Find the value of $\\frac{1}{2}$ + 3' })).toBe(false);
    expect(isEmailSafeQuestion({ questionText: 'What fraction of the figure is shaded?' })).toBe(false);
    expect(isEmailSafeQuestion({ questionText: 'What is 12 x 4?', questionLatex: '12 \\times 4' })).toBe(false);
    expect(isEmailSafeQuestion({ questionText: 'Tap the right bar to answer.', interactionType: 'chartTap' })).toBe(false);
    expect(isEmailSafeQuestion({ questionText: 'Short?' })).toBe(false);
    expect(isEmailSafeQuestion({ questionText: 'x'.repeat(300) })).toBe(false);
  });
});

describe('the emails', () => {
  const input = {
    studentName: 'Aanya',
    questionsAnswered: 42, questionsCorrect: 31, daysPractised: 4, streakDays: 3,
    topics: [{ name: 'Decimals', answered: 20, correct: 15 }],
    bandMoves: [{ name: 'Decimals', from: 'Keep practising', to: 'Getting there' }],
    helpsNext: 'Fractions',
    proof: {
      topicName: 'Decimals', missedDay: 'Monday', missedText: 'What is 0.7 + 0.45?',
      solvedDay: 'Friday', solvedText: 'What is 0.6 + 0.38?',
    },
    ctaUrl: 'https://example.com/parent/abc',
    ctaLabel: 'See the full picture',
    unsubscribeUrl: 'https://example.com/auth/unsubscribe?token=abc.def',
    now: NOW,
  };

  it('shows the small honest numbers, the pair, the move and the unsubscribe link', () => {
    const { subject, html } = buildReportEmail(input);
    expect(subject).toBe("Aanya's week on MathSpark");
    expect(html).toContain('questions answered');
    expect(html).toContain('days practised');
    expect(html).toContain('31 of the 42 answers were right.');
    expect(html).toContain('On Monday, Aanya found this one tricky:');
    expect(html).toContain('What is 0.7 + 0.45?');
    expect(html).toContain('By Friday, Aanya got this one right on the first try, with no hints:');
    expect(html).toContain('What is 0.6 + 0.38?');
    expect(html).toContain('from "Keep practising" to "Getting there"');
    expect(html).toContain('https://example.com/auth/unsubscribe?token=abc.def');
    expect(html).toContain('Sunday, 27 December 2026');
  });

  it('leaves out the pair, the moves and the next step when there are none', () => {
    const { html } = buildReportEmail({ ...input, proof: null, bandMoves: [], helpsNext: null });
    expect(html).not.toContain('Learning you can see');
    expect(html).not.toContain('Moved up this week');
    expect(html).not.toContain('What helps next');
  });

  it('never tells a parent their child failed or is weak', () => {
    const all = buildReportEmail(input).html + buildQuietWeekEmail(input).html;
    for (const word of ['fail', 'weak', 'wrong', 'incorrect', 'poor', 'behind', 'struggl', 'Needs More Practice']) {
      expect(all.toLowerCase()).not.toContain(word.toLowerCase());
    }
  });

  it('escapes the name and the question text', () => {
    const { html } = buildReportEmail({
      ...input, studentName: '<i>A</i>',
      proof: { ...input.proof, missedText: 'Is 3 < 5 & 5 > 3?' },
    });
    expect(html).not.toContain('<i>A</i>');
    expect(html).toContain('Is 3 &lt; 5 &amp; 5 &gt; 3?');
  });

  it('writes a short, kind note after a quiet week, with the unsubscribe link', () => {
    const { subject, html } = buildQuietWeekEmail(input);
    expect(subject).toBe('We missed Aanya this week');
    expect(html).toContain("that's fine");
    expect(html).toContain('https://example.com/auth/unsubscribe?token=abc.def');
  });
});
