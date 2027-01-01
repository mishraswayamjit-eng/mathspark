import { describe, expect, it } from 'vitest';
import { buildParentReport, type ParentReportInput } from '@/lib/parentReport/buildReport';
import { nodeTopicRows } from '@/lib/student/nodeTopics';
import { countInBand, groupTopicsByBand, overallRight, progressTopicRows } from '@/lib/student/progressView';
import { getTopicsForGrade } from '@/data/topicTree';

// The parent's report is built from stored rows only. These fixtures stand in
// for the database: a Grade 5 child who practised several topics (all stored
// under the one "grade5" database topic), took tests, watched walk-throughs and
// did flashcards, with answers either side of an India-time midnight.

// Thursday 31 December 2026, 12:00 in India (06:30 UTC).
const NOW = new Date('2026-12-31T06:30:00.000Z');
const at = (iso: string) => new Date(iso);

/** The Brain Engine's stored per-node rows (StudentAnalytics.topicMastery). */
const STORED = [
  { topicId: 'gr5_equations', mastery: 0.86, accuracy: 0.95, attemptsCount: 20, status: 'mastered' },
  { topicId: 'gr5_fractions', mastery: 0.7, accuracy: 0.8, attemptsCount: 10, status: 'strong' },
  { topicId: 'gr5_divisibility', mastery: 0.3, accuracy: 0.25, attemptsCount: 4, status: 'weak' },
  { topicId: 'gr5_speed', mastery: 0.75, accuracy: 1, attemptsCount: 5, status: 'strong' },
  // A row from an earlier grade: not a Grade 5 topic, so never listed.
  { topicId: 'gr4_numbers', mastery: 0.9, accuracy: 1, attemptsCount: 30, status: 'mastered' },
];

const GRADE5_ROW = [{ id: 'grade5', name: 'Grade 5 — IPM Practice', attempted: 56, correct: 45 }];

function grade5Input(over: Partial<ParentReportInput> = {}): ParentReportInput {
  return {
    now: NOW,
    student: { name: 'Sia', grade: 5 },
    gradeTopics: GRADE5_ROW,
    storedNodeMastery: STORED,
    practiceMoments: [
      at('2026-12-30T19:00:00.000Z'), // Thu 31 Dec, 00:30 in India (still the 30th in UTC)
      at('2026-12-30T10:00:00.000Z'), // Wed 30 Dec
      at('2026-12-29T09:02:00.000Z'), // Tue 29 Dec
      at('2026-12-29T09:01:00.000Z'),
      at('2026-12-29T09:00:00.000Z'),
      at('2026-12-28T05:00:00.000Z'), // Mon 28 Dec: a Daily Challenge finished
      at('2026-12-24T18:31:00.000Z'), // Fri 25 Dec, 00:01 in India: inside the week
      at('2026-12-24T18:29:00.000Z'), // Thu 24 Dec, 23:59 in India: outside the week
    ].map((createdAt) => ({ createdAt })),
    totalSolved: 45,
    tests: [
      {
        type: 'quick', totalQuestions: 15, score: 12, timeLimitMs: 20 * 60_000,
        startedAt: at('2026-12-29T10:00:00.000Z'), completedAt: at('2026-12-29T10:15:00.000Z'),
      },
      {
        type: 'ipm', totalQuestions: 40, score: 28, timeLimitMs: 60 * 60_000,
        startedAt: at('2026-12-10T10:00:00.000Z'), completedAt: at('2026-12-10T11:30:00.000Z'),
      },
    ],
    testsFinished: 2,
    contentViews: [
      { kind: 'teach', completedAt: at('2026-12-29T11:00:00.000Z') },
      { kind: 'teach', completedAt: at('2026-12-20T11:00:00.000Z') },
      { kind: 'teach', completedAt: at('2026-12-12T11:00:00.000Z') },
      { kind: 'teach', completedAt: null }, // opened, not watched to the end
      { kind: 'hands_on', completedAt: at('2026-12-15T11:00:00.000Z') },
      { kind: 'drill', completedAt: at('2026-12-16T11:00:00.000Z') },
      { kind: 'drill', completedAt: at('2026-12-17T11:00:00.000Z') },
      { kind: 'daily_challenge', completedAt: at('2026-12-28T05:00:00.000Z') },
    ],
    lessonLevels: [
      { completedAt: at('2026-12-30T08:00:00.000Z'), durationSec: 300 },
      { completedAt: at('2026-12-01T08:00:00.000Z'), durationSec: 400 },
    ],
    flashcardSessions: [
      { createdAt: at('2026-12-31T04:00:00.000Z'), cardsReviewed: 20, duration: 120 },
      { createdAt: at('2026-12-02T04:00:00.000Z'), cardsReviewed: 10, duration: 90 },
    ],
    weekAnswerTimesMs: [60_000, 30_000, 0],
    ...over,
  };
}

describe('buildParentReport: a Grade 5 child with real practice', () => {
  const report = buildParentReport(grade5Input());

  it('lists every Grade 5 topic, not one "IPM Practice" row', () => {
    expect(report.stats.topicsTotal).toBe(getTopicsForGrade(5).length);
    const ids = report.families.flatMap((f) => f.started.map((t) => t.id));
    expect(ids).not.toContain('grade5');
    expect(ids.sort()).toEqual(['gr5_divisibility', 'gr5_equations', 'gr5_fractions', 'gr5_speed']);
  });

  it('gives each topic its attempts and accuracy from the stored rows', () => {
    const all = report.families.flatMap((f) => f.started);
    const eq = all.find((t) => t.id === 'gr5_equations');
    expect(eq).toMatchObject({ name: 'Equations', attempted: 20, correct: 19, pct: 95, band: 'mastered' });
    const fr = all.find((t) => t.id === 'gr5_fractions');
    expect(fr).toMatchObject({ attempted: 10, correct: 8, pct: 80, band: 'strong' });
    const dv = all.find((t) => t.id === 'gr5_divisibility');
    expect(dv).toMatchObject({ attempted: 4, correct: 1, pct: 25, band: 'keep_practising' });
  });

  it('groups topics under the five families, in their fixed order, best first', () => {
    expect(report.families.map((f) => f.family)).toEqual(['parts', 'algebra', 'number', 'comparing', 'shape']);
    const comparing = report.families.find((f) => f.family === 'comparing');
    expect(comparing?.title).toBe('Comparing');
    expect(comparing?.started.map((t) => t.id)).toEqual(['gr5_speed', 'gr5_divisibility']);
    expect(comparing?.notStarted).toEqual(['HCF & LCM', 'Ratio, Proportion & Variation']);
    const shape = report.families.find((f) => f.family === 'shape');
    expect(shape?.started).toEqual([]);
    expect(shape?.notStarted).toEqual(['Angles & Lines', 'Triangles', 'Area & Perimeter']);
  });

  it('counts "Mastered" exactly as the child\'s Progress page does', () => {
    // The Progress page: progressTopicRows over the dashboard's nodeTopics, then the bands.
    const progressGroups = groupTopicsByBand(progressTopicRows({
      topics: GRADE5_ROW,
      nodeTopics: nodeTopicRows(STORED, 5),
    }));
    expect(report.stats.mastered).toBe(countInBand(progressGroups, 'mastered'));
    expect(report.stats.mastered).toBe(2); // Equations (95%, 20) and Speed (100%, 5)
    expect(report.stats.started).toBe(4);
  });

  it('never calls a topic Mastered from fewer than 5 answers', () => {
    const few = buildParentReport(grade5Input({
      storedNodeMastery: [{ topicId: 'gr5_angles', mastery: 0.8, accuracy: 1, attemptsCount: 3, status: 'strong' }],
    }));
    expect(few.stats.mastered).toBe(0);
    const angles = few.families.flatMap((f) => f.started).find((t) => t.id === 'gr5_angles');
    expect(angles?.band).toBe('strong');
  });

  it('puts strengths first and names what needs more practice', () => {
    expect(report.strengths.map((t) => t.id)).toEqual(['gr5_speed', 'gr5_equations', 'gr5_fractions']);
    expect(report.toPractise.map((t) => t.id)).toEqual(['gr5_divisibility']);
  });

  it('keeps % right and "Solved" as on the Progress page', () => {
    expect(report.overall).toEqual(overallRight(GRADE5_ROW));
    expect(report.overall).toEqual({ attempted: 56, correct: 45, pct: 80 });
    expect(report.stats.totalSolved).toBe(45);
  });

  it('counts the week in India-time days, today last', () => {
    expect(report.weeklyData.map((d) => d.date)).toEqual(['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu']);
    // 00:01 on 25 Dec in India is in; 23:59 on 24 Dec is not; 00:30 on 31 Dec is today.
    expect(report.weeklyData.map((d) => d.count)).toEqual([1, 0, 0, 1, 3, 1, 1]);
    expect(report.week.questions).toBe(7);
    expect(report.week.activeDays).toBe(5);
  });

  it('counts the streak from the same moments (a Daily Challenge day counts)', () => {
    // 31, 30, 29 and 28 Dec (the 28th only from the Daily Challenge); the 27th is empty.
    expect(report.stats.streakDays).toBe(4);
  });

  it('lists finished tests with their scores, newest first', () => {
    expect(report.tests.finished).toBe(2);
    expect(report.tests.recent).toEqual([
      { label: 'Quick test', score: 12, totalQuestions: 15, pct: 80, completedAt: '2026-12-29T10:15:00.000Z' },
      { label: 'Full mock', score: 28, totalQuestions: 40, pct: 70, completedAt: '2026-12-10T11:30:00.000Z' },
    ]);
    expect(report.week.testsFinished).toBe(1);
  });

  it('counts lessons, walk-throughs, drills, Daily Challenges and flashcards', () => {
    expect(report.learning).toEqual({
      lessonLevels: 2,
      walkthroughs: 3,
      handsOn: 1,
      drills: 2,
      dailyChallenges: 1,
      flashcardSessions: 2,
      flashcardCards: 30,
    });
    expect(report.week.lessonsFinished).toBe(1);
    expect(report.week.flashcardSessions).toBe(1);
  });

  it('adds up the time it has: answers, the test, flashcards and the lesson this week', () => {
    // 90 s of answers + 15 min test + 120 s flashcards + 300 s lesson = 1410 s, about 24 min.
    expect(report.week.minutes).toBe(24);
  });

  it('caps a test left open at its time limit', () => {
    const open = buildParentReport(grade5Input({
      weekAnswerTimesMs: [],
      lessonLevels: [],
      flashcardSessions: [],
      tests: [{
        type: 'quick', totalQuestions: 15, score: 9, timeLimitMs: 20 * 60_000,
        startedAt: at('2026-12-29T10:00:00.000Z'), completedAt: at('2026-12-29T15:00:00.000Z'),
      }],
    }));
    expect(open.week.minutes).toBe(20);
  });
});

describe('buildParentReport: other children', () => {
  it('a Grade 4 child gets the Grade 4 topics, as on the Progress page', () => {
    const stored = [
      { topicId: 'gr4_equations', mastery: 0.8, accuracy: 17 / 18, attemptsCount: 18, status: 'mastered' },
      { topicId: 'gr4_fractions', mastery: 0.5, accuracy: 30 / 52, attemptsCount: 52, status: 'developing' },
    ];
    const gradeTopics = [
      { id: 'ch14', name: 'Equations', attempted: 18, correct: 17 },
      { id: 'ch07-08', name: 'Fractions', attempted: 52, correct: 30 },
    ];
    const report = buildParentReport({
      ...grade5Input(),
      student: { name: 'Arjun', grade: 4 },
      storedNodeMastery: stored,
      gradeTopics,
    });
    const progressGroups = groupTopicsByBand(progressTopicRows({ topics: gradeTopics, nodeTopics: nodeTopicRows(stored, 4) }));
    expect(report.stats.topicsTotal).toBe(getTopicsForGrade(4).length);
    expect(report.stats.mastered).toBe(countInBand(progressGroups, 'mastered'));
    expect(report.stats.mastered).toBe(1);
    expect(report.toPractise.map((t) => t.id)).toEqual(['gr4_fractions']);
    expect(report.overall).toEqual({ attempted: 70, correct: 47, pct: 67 });
  });

  it('a grade with no topic tree keeps one row per database topic', () => {
    const report = buildParentReport({
      ...grade5Input(),
      student: { name: 'Kiran', grade: 1 },
      storedNodeMastery: null,
      gradeTopics: [
        { id: 'ch14', name: 'Equations', attempted: 18, correct: 17 },
        { id: 'ch18', name: 'Angles', attempted: 0, correct: 0 },
      ],
    });
    expect(report.stats.topicsTotal).toBe(2);
    expect(report.stats.mastered).toBe(1);
    expect(report.families.map((f) => f.family)).toEqual(['algebra', 'shape']);
    expect(report.families.find((f) => f.family === 'shape')?.notStarted).toEqual(['Angles']);
  });

  it('a new child: zeros, no time, no tests, every topic not started', () => {
    const report = buildParentReport({
      now: NOW,
      student: { name: 'Meera', grade: 5 },
      gradeTopics: [{ id: 'grade5', name: 'Grade 5 — IPM Practice', attempted: 0, correct: 0 }],
      storedNodeMastery: null,
      practiceMoments: [],
      totalSolved: 0,
      tests: [],
      testsFinished: 0,
      contentViews: [],
      lessonLevels: [],
      flashcardSessions: [],
      weekAnswerTimesMs: [],
    });
    expect(report.stats).toEqual({ totalSolved: 0, streakDays: 0, mastered: 0, started: 0, topicsTotal: 24 });
    expect(report.overall.pct).toBe(0);
    expect(report.strengths).toEqual([]);
    expect(report.week).toEqual({
      questions: 0, activeDays: 0, testsFinished: 0, lessonsFinished: 0, flashcardSessions: 0, minutes: null,
    });
    expect(report.tests).toEqual({ finished: 0, recent: [] });
    expect(report.families.every((f) => f.started.length === 0)).toBe(true);
  });

  it('reads stored rows kept as a JSON string (older rows)', () => {
    const report = buildParentReport(grade5Input({ storedNodeMastery: JSON.stringify(STORED) }));
    expect(report.stats.mastered).toBe(2);
  });
});

describe('buildParentReport: exam readiness', () => {
  const ALL = new Set(getTopicsForGrade(5).map((n) => n.id));

  it('is left out unless the loader hands in the topics with questions', () => {
    expect(buildParentReport(grade5Input()).examReady).toBeNull();
    expect(buildParentReport(grade5Input({ examReady: null })).examReady).toBeNull();
  });

  it('is built from the same topic rows as the list, strengths included', () => {
    const report = buildParentReport(grade5Input({ examReady: { withQuestions: ALL } }));
    const view = report.examReady;
    if (!view || view.status !== 'ready') throw new Error('expected a view');
    expect(view.started).toBe(true);
    // The Strong topics are the report's Strong and Mastered bands.
    const strongIds = report.families.flatMap((f) => f.started).filter((t) => t.band === 'strong' || t.band === 'mastered').map((t) => t.id);
    expect(view.strong.map((t) => t.id).sort()).toEqual(strongIds.sort());
    expect(view.next).toHaveLength(3);
    view.next.forEach((t) => expect(t.href).toBe(`/topic/${t.id}`));
  });

  it('says so kindly when the topics with questions could not be read', () => {
    expect(buildParentReport(grade5Input({ examReady: { withQuestions: null } })).examReady).toEqual({ status: 'unavailable' });
  });
});
