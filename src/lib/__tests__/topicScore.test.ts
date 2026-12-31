import { describe, it, expect, vi } from 'vitest';

// The loader half of nextAction talks to the database; nothing here does.
vi.mock('../db', () => import('../__mocks__/db'));

import { rankNextActions, signalFacts, type NextAction } from '../brain/nextAction';
import {
  FAMILY_CAP,
  NEW_TOPIC_NEED,
  READINESS_DAMP,
  daysAgo,
  istDaysBetween,
  pickReviewTopics,
  pickTopics,
  REASON_VARIANTS,
  scoreTopics,
  topicFactsFromAnswers,
  topicReason,
  withDistinctReasons,
  type TopicFacts,
} from '../brain/topicScore';
import { examWeightOf } from '../brain/examWeight';
import { buildNudges } from '../brain/rules';
import { buildThenList, type ThenItem } from '../student/thenList';
import { getTopicsForGrade } from '@/data/topicTree';
import { topicFamily } from '@/data/topicColors';
import { SIA_AS_SEEN, SIA_LIKE, sampleRankInput, type SampleChild } from '../brain/samples';

// ── Helpers ──────────────────────────────────────────────────────────────────

/** What Home shows for a sample child: the hero and the "Then" rows. */
function home(child: SampleChild): { hero: NextAction; then: ThenItem[]; all: NextAction[] } {
  const all = rankNextActions(sampleRankInput(child));
  const hero = all[0];
  const then = buildThenList({ href: hero.href, topicId: hero.nodeId, kind: hero.actionType }, all.slice(1), []);
  return { hero, then, all };
}

function scoresOf(child: SampleChild) {
  return scoreTopics(sampleRankInput(child).nodes.map(signalFacts));
}

function fact(nodeId: string, over: Partial<TopicFacts> = {}): TopicFacts {
  const node = getTopicsForGrade(5).find((n) => n.id === nodeId);
  return {
    nodeId,
    name: node ? node.name : nodeId,
    extra: node ? node.extra === true : false,
    weight: examWeightOf(nodeId),
    attempts: 0,
    accuracy: 0,
    daysSince: null,
    recent: [],
    ...over,
  };
}

const EASY_OPS = ['gr5_operations1', 'gr5_operations2'];

/** Only words a child should read, and one sentence. */
/** No past papers, counts of papers or years in words a child or parent reads. */
function expectNoPapers(text: string): void {
  expect(text).not.toMatch(/papers?\b|\b(19|20)\d\d\b/i);
}

function expectKind(text: string): void {
  expect(text).not.toMatch(/wrong|incorrect|fail|error|mistake|bad|poor|weak/i);
  expect(text).not.toMatch(/a great one to practise next|Lots of new questions|good one to start/i);
}

// ── The owner's screen ───────────────────────────────────────────────────────

describe('Sia as the old rules saw her (the owner\'s screen)', () => {
  it('keeps the lesson on yesterday\'s missed question first, and says when it was', () => {
    const { hero } = home(SIA_AS_SEEN);
    expect(hero.ruleId).toBe('explain_missed');
    expect(hero.nodeId).toBe('gr5_squares');
    expect(hero.reason).toBe(
      'Yesterday, a Square Numbers & Roots question was tricky, so Sparky will show you how it works and then you can try one like it.',
    );
  });

  it('no longer sends her to Multiplication & Division or Addition & Subtraction', () => {
    const { all, then } = home(SIA_AS_SEEN);
    for (const a of all) expect(EASY_OPS).not.toContain(a.nodeId);
    // Before: Decimal Fractions (tried once), Multiplication & Division, Addition & Subtraction.
    // Now: the owner's core topics first (src/data/examEmphasis.ts), then her stale overlap topic.
    expect(then.map((t) => t.topicId)).toEqual(['gr5_variation', 'gr5_sequences', 'gr5_decimals']);
    expect(then.map((t) => t.reason)).toEqual([
      // Two rows with the same numbers: the second gets another wording, never the same line twice.
      '2 of your last 5 answers were tricky, and it is a big topic in IPM-style exams.',
      '2 of your last 5 answers were tricky, and it is a key topic for IPM-style exams.',
      'Last practised 14 days ago, and it is a big topic in IPM-style exams.',
    ]);
  });

  it('ranks the two basic operations last of all her exam topics, held back by what she is strong on', () => {
    const scored = scoresOf(SIA_AS_SEEN).filter((t) => !t.extra);
    expect(scored.slice(-2).map((t) => t.nodeId).sort()).toEqual(EASY_OPS);
    for (const t of scored.slice(-2)) {
      expect(t.readiness).toBe(READINESS_DAMP);
      expect(['gr5_equations', 'gr5_speed', 'gr5_bodmas', 'gr5_interest']).toContain(t.heldBackBy);
    }
  });

  it('nudges a spaced review only with the real number of days, and not for a topic already on screen', () => {
    const scored = scoresOf(SIA_AS_SEEN);
    const reviews = pickReviewTopics(scored);
    expect(reviews.map((t) => [t.nodeId, t.daysSince])).toEqual([['gr5_decimals', 14], ['gr5_placevalue', 20]]);
    const nudges = buildNudges({
      now: new Date('2026-12-31T05:00:00Z'),
      masteries: [],
      topPriorityNodeId: scored[0].nodeId,
      streakToday: 0,
      streakBeforeToday: 0,
      accuracyDropNodeIds: [],
      daysUntilExam: null,
      daysSinceMock: 2,
      reviewTopics: reviews.map((t) => ({ nodeId: t.nodeId, name: t.name, daysSince: t.daysSince ?? 0 })),
    });
    const onScreen = home(SIA_AS_SEEN).then.map((t) => t.topicId);
    const shown = nudges.filter((n) => !n.topicId || onScreen.indexOf(n.topicId) === -1);
    expect(shown.map((n) => n.message)).toEqual([
      'You last practised Numbers & Place Value 20 days ago. Want a quick refresher?',
    ]);
  });
});

describe('a Sia-like child: strong on Equations and Speed, middling Fractions and Decimals', () => {
  it('ranks the easy, light, unstarted topics below every heavier unstarted topic', () => {
    const scored = scoresOf(SIA_LIKE);
    const byId: Record<string, (typeof scored)[number]> = {};
    for (const t of scored) byId[t.nodeId] = t;
    const heavyNew = scored.filter((t) => t.state === 'new' && !t.extra && EASY_OPS.indexOf(t.nodeId) === -1 &&
      t.weight > byId.gr5_operations2.weight);
    expect(heavyNew.length).toBeGreaterThanOrEqual(10);
    for (const t of heavyNew) {
      expect(t.score).toBeGreaterThan(byId.gr5_operations2.score);
      expect(t.score).toBeGreaterThan(byId.gr5_operations1.score);
    }
  });

  it('shows the missed question, a review, a gap and a heavy new topic, from three families', () => {
    const { hero, then } = home(SIA_LIKE);
    expect(hero.nodeId).toBe('gr5_squares');
    expect(then.map((t) => t.topicId)).toEqual(['gr5_placevalue', 'gr5_profitloss', 'gr5_hcflcm']);
    expect(then.map((t) => t.title)).toEqual([
      'Quick review: Numbers & Place Value',
      'Start Profit & Loss',
      'Start HCF & LCM',
    ]);
    expect(then[1].reason).toBe('New for you, and it is a big topic in IPM-style exams.');
    // Both are new and big exam topics: the second row is worded differently.
    expect(then[2].reason).toBe('New for you, and IPM-style exams often test it.');
  });

  it('would not hold the operations back for a child who is not strong on what builds on them', () => {
    const shaky: SampleChild = {
      ...SIA_LIKE,
      topics: SIA_LIKE.topics.map((t) => ({ ...t, accuracy: Math.min(t.accuracy, 0.5) })),
    };
    const ops = scoresOf(shaky).find((t) => t.nodeId === 'gr5_operations2')!;
    expect(ops.readiness).toBe(1);
    expect(ops.heldBackBy).toBeNull();
  });
});

// ── Home list rules ──────────────────────────────────────────────────────────

describe('the Home list', () => {
  const children: SampleChild[] = [SIA_AS_SEEN, SIA_LIKE];

  it('never repeats the hero\'s topic, and never holds three of one family', () => {
    for (const child of children) {
      const { hero, then } = home(child);
      const ids = [hero.nodeId, ...then.map((t) => t.topicId)].filter(Boolean) as string[];
      expect(new Set(ids).size).toBe(ids.length);
      const families: Record<string, number> = {};
      for (const id of ids) families[topicFamily(id)] = (families[topicFamily(id)] || 0) + 1;
      for (const k of Object.keys(families)) expect(families[k]).toBeLessThanOrEqual(FAMILY_CAP);
    }
  });

  it('speaks kindly and drops the old vague templates', () => {
    for (const child of children) {
      const { all } = home(child);
      for (const a of all) {
        expectKind(`${a.title} ${a.reason}`);
        expect(a.reason).toMatch(/^[^.!?]+[.!?]$/);
      }
    }
  });

  it('never shows the same reason twice, and never cites past papers, paper counts or years', () => {
    const NEW_CHILD: SampleChild = { name: 'New', grade: 5, topics: [], daysSinceLastMock: null };
    for (const child of [...children, NEW_CHILD]) {
      const { all } = home(child);
      const reasons = all.map((a) => a.reason);
      expect(new Set(reasons).size).toBe(reasons.length);
      for (const r of reasons) expectNoPapers(r);
    }
  });
});

describe('reason wording', () => {
  it('never names papers, counts of papers or years, for any topic in any state', () => {
    for (const grade of [2, 3, 4, 5, 6, 7, 8, 9]) {
      for (const node of getTopicsForGrade(grade)) {
        for (const state of ['new', 'practising', 'strong'] as const) {
          for (let v = 0; v < REASON_VARIANTS; v++) {
            expectNoPapers(topicReason({
              nodeId: node.id, state, attempts: state === 'new' ? 0 : 10, accuracy: 0.7,
              daysSince: state === 'new' ? null : 9, recentCount: 5, recentMisses: 1, focus: false,
            }, v));
          }
        }
      }
    }
  });

  it('gives repeated reasons another wording by row position, the same way every time', () => {
    const facts = ['gr5_squares', 'gr5_profitloss', 'gr5_hcflcm', 'gr5_variation'].map((id) => fact(id));
    const rows = scoreTopics(facts);
    // All four are new and big exam topics: the same line before varying.
    expect(new Set(rows.map((t) => t.reason)).size).toBe(1);
    const varied = withDistinctReasons(rows);
    expect(varied.map((t) => t.reason)).toEqual([
      'New for you, and it is a big topic in IPM-style exams.',
      'New for you, and it comes up often in IPM-style exams.',
      'New for you, and it is a key topic for IPM-style exams.',
      'New for you, and IPM-style exams often test it.',
    ]);
    expect(withDistinctReasons(rows).map((t) => t.reason)).toEqual(varied.map((t) => t.reason));
    // Only the wording changes: the same topics, in the same order, with the same scores.
    expect(varied.map((t) => [t.nodeId, t.score])).toEqual(rows.map((t) => [t.nodeId, t.score]));
  });

  it('also steps around reasons already in the list above', () => {
    const [row] = scoreTopics([fact('gr5_squares')]);
    const [varied] = withDistinctReasons([row], [row.reason]);
    expect(varied.reason).not.toBe(row.reason);
    expect(varied.reason.startsWith('New for you, and ')).toBe(true);
  });

  it('varies "New for you" itself when there is no exam line', () => {
    const rows = scoreTopics(['gr5_counting', 'gr5_mixed'].map((id) => fact(id)));
    const reasons = withDistinctReasons(rows).map((t) => t.reason);
    expect(reasons[0]).toBe('New for you.');
    expect(new Set(reasons).size).toBe(2);
  });
});

describe('a brand-new Grade 5 child', () => {
  const NEW_CHILD: SampleChild = { name: 'New', grade: 5, topics: [], daysSinceLastMock: null };

  it('starts gently on the heaviest IPM topic, then three more from different families', () => {
    const { hero, then } = home(NEW_CHILD);
    expect(hero.ruleId).toBe('new_start');
    expect(hero.nodeId).toBe('gr5_equations');
    expect(hero.reason).toBe("Let's try a few questions together so Sparky can find the best next step for you.");
    // Decimal Fractions is the second "number" topic (the cap is two), Percentage would be next.
    expect(then.map((t) => t.topicId)).toEqual(['gr5_squares', 'gr5_profitloss', 'gr5_hcflcm']);
    for (const t of then) {
      expect(t.title.startsWith('Start ')).toBe(true);
      expect(t.reason.startsWith('New for you')).toBe(true);
    }
    // Three new, big exam topics: three different wordings.
    expect(new Set(then.map((t) => t.reason)).size).toBe(3);
  });

  it('is never sent to an extra-practice topic or a light basic topic first', () => {
    const { all } = home(NEW_CHILD);
    for (const a of all) {
      expect(['gr5_counting', 'gr5_measurement', 'gr5_mixed', ...EASY_OPS]).not.toContain(a.nodeId);
    }
  });
});

describe('a child who has mastered everything', () => {
  const ages: Record<string, number> = {
    gr5_placevalue: 3, gr5_fractions: 25, gr5_area: 16, gr5_decimals: 2, gr5_percentage: 30,
  };
  const MASTERED: SampleChild = {
    name: 'Kabir',
    grade: 5,
    daysSinceLastMock: 1,
    topics: getTopicsForGrade(5).filter((n) => !n.extra).map((n) => ({
      nodeId: n.id, attempts: 20, accuracy: 0.95, daysSince: ages[n.id] ?? 5, recent: 'RRRRR',
    })),
  };

  it('is offered review by decay: the long-unpractised heavy topics first, with the days said', () => {
    const { all } = home(MASTERED);
    expect(all[0].ruleId).toBe('review_idle');
    // These three share a tier (the Grade 4 overlap), so the longest gap leads: Percentage (30 days), Fractions (25), Area (16).
    expect(all.slice(0, 3).map((a) => a.nodeId)).toEqual(['gr5_percentage', 'gr5_fractions', 'gr5_area']);
    expect(all[0].reason).toContain('last practised 30 days ago');
    const scored = scoresOf(MASTERED);
    expect(pickReviewTopics(scored).map((t) => t.nodeId)).toEqual(['gr5_percentage', 'gr5_fractions']);
  });
});

// ── The score itself ─────────────────────────────────────────────────────────

describe('scoreTopics', () => {
  it('counts a topic never tried as half known, and smooths one answer', () => {
    const [t] = scoreTopics([fact('gr5_fractions')]);
    expect(t.need).toBe(NEW_TOPIC_NEED);
    const [one] = scoreTopics([fact('gr5_fractions', { attempts: 1, accuracy: 0, daysSince: 0, recent: [false] })]);
    expect(one.need).toBeCloseTo(2 / 3, 10);
  });

  it('is stable: the same facts in any order give the same order, ties on weight then id', () => {
    const facts = [
      fact('gr5_hcflcm', { attempts: 6, accuracy: 0.5, daysSince: 2, recent: [true, false] }),
      fact('gr5_angles', { attempts: 6, accuracy: 0.5, daysSince: 2, recent: [true, false] }),
      fact('gr5_algebra', { attempts: 6, accuracy: 0.5, daysSince: 2, recent: [true, false] }),
    ];
    const a = scoreTopics(facts).map((t) => t.nodeId);
    const b = scoreTopics(facts.slice().reverse()).map((t) => t.nodeId);
    expect(b).toEqual(a);
    // Same numbers: the heavier IPM weight goes first.
    expect(a).toEqual(['gr5_hcflcm', 'gr5_angles', 'gr5_algebra']);

    const sameWeight = [
      fact('gr5_triangles', { weight: 0.02 }),
      fact('gr5_divisibility', { weight: 0.02 }),
    ];
    expect(scoreTopics(sameWeight).map((t) => t.nodeId)).toEqual(['gr5_divisibility', 'gr5_triangles']);
    expect(scoreTopics(sameWeight.slice().reverse()).map((t) => t.nodeId)).toEqual(['gr5_divisibility', 'gr5_triangles']);
  });

  it('puts every exam topic before every extra-practice topic', () => {
    const scored = scoreTopics([
      fact('gr5_mixed', { attempts: 3, accuracy: 0, daysSince: 25, recent: [false, false, false] }),
      fact('gr5_integers', { attempts: 20, accuracy: 0.95, daysSince: 0, recent: [true, true, true] }),
    ]);
    expect(scored.map((t) => t.nodeId)).toEqual(['gr5_integers', 'gr5_mixed']);
  });

  it('gives a focus topic a small lift and says so', () => {
    const plain = scoreTopics([fact('gr5_angles', { attempts: 8, accuracy: 0.8, daysSince: 1, recent: [true] })])[0];
    const focus = scoreTopics([fact('gr5_angles', { attempts: 8, accuracy: 0.8, daysSince: 1, recent: [true], focus: true })])[0];
    expect(focus.score - plain.score).toBeCloseTo(0.05, 10);
    expect(focus.reason).toBe('You picked this as a focus topic, and it is a big topic in IPM-style exams.');
  });

  it('builds every reason from the topic\'s own numbers', () => {
    const tricky = scoreTopics([fact('gr5_hcflcm', { attempts: 9, accuracy: 0.6, daysSince: 1, recent: [false, true, false, false, true] })])[0];
    expect(tricky.reason).toBe('3 of your last 5 answers were tricky, and it is a big topic in IPM-style exams.');
    const stale = scoreTopics([fact('gr5_operations1', { attempts: 4, accuracy: 0.75, daysSince: 9, recent: [true, true, false, true] })])[0];
    // Addition & Subtraction is not a big exam topic: no exam line.
    expect(stale.reason).toBe('Last practised 9 days ago.');
    const steady = scoreTopics([fact('gr5_integers', { attempts: 10, accuracy: 0.7, daysSince: 2, recent: [true, true, false, true, true] })])[0];
    expect(steady.reason).toBe('7 of your 10 answers right so far.');
    const strongOld = scoreTopics([fact('gr5_decimals', { attempts: 12, accuracy: 0.9, daysSince: 8, recent: [true] })])[0];
    expect(strongOld.state).toBe('strong');
    expect(strongOld.reason).toBe('You were strong here, last practised 8 days ago, and it is a big topic in IPM-style exams.');
  });

  it('spreads a list over families while others are left, and fills from the rest when not', () => {
    const facts = ['gr5_placevalue', 'gr5_decimals', 'gr5_squares', 'gr5_operations2', 'gr5_fractions']
      .map((id) => fact(id));
    const picked = pickTopics(scoreTopics(facts), 3);
    const fam = picked.map((t) => topicFamily(t.nodeId));
    expect(fam.filter((f) => f === 'number').length).toBeLessThanOrEqual(2);
    expect(picked.map((t) => t.nodeId)).toContain('gr5_fractions');
    // Only "number" topics: the cap gives way so the list is still full.
    const onlyNumber = pickTopics(scoreTopics(['gr5_placevalue', 'gr5_decimals', 'gr5_squares'].map((id) => fact(id))), 3);
    expect(onlyNumber).toHaveLength(3);
  });
});

// ── India-time days ──────────────────────────────────────────────────────────

describe('days since last practised, in India time', () => {
  it('turns over at midnight in India, not after 24 hours', () => {
    // 23:50 on the 30th in India, then 00:10 on the 31st: yesterday, though 20 minutes apart.
    expect(istDaysBetween(new Date('2026-12-30T18:20:00Z'), new Date('2026-12-30T18:40:00Z'))).toBe(1);
    // 00:10 and 23:50 on the same India day: today, though almost 24 hours apart.
    expect(istDaysBetween(new Date('2026-12-30T18:40:00Z'), new Date('2026-12-31T18:20:00Z'))).toBe(0);
    // 18:29 UTC is 23:59 in India; 18:30 UTC is the next India day.
    expect(istDaysBetween(new Date('2026-12-21T18:29:00Z'), new Date('2026-12-31T18:30:00Z'))).toBe(11);
    expect(daysAgo(0)).toBe('today');
    expect(daysAgo(1)).toBe('yesterday');
    expect(daysAgo(9)).toBe('9 days ago');
  });

  it('reads the latest answer of each topic from real answer times', () => {
    const now = new Date('2026-12-31T00:30:00Z'); // 06:00 on the 31st in India
    const nodes = getTopicsForGrade(5).filter((n) => n.id === 'gr5_fractions' || n.id === 'gr5_decimals');
    const facts = topicFactsFromAnswers(nodes, [
      // Newest first. 23:45 on the 30th in India: "yesterday".
      { isCorrect: false, createdAt: new Date('2026-12-30T18:15:00Z'), question: { topicId: 'grade5', subTopic: 'Grade 5 — Fractions (fraction)' } },
      { isCorrect: true, createdAt: new Date('2026-12-20T10:00:00Z'), question: { topicId: 'grade5', subTopic: 'Grade 5 — Decimals (decimal)' } },
      { isCorrect: true, createdAt: new Date('2026-12-19T10:00:00Z'), question: { topicId: 'grade5', subTopic: 'Grade 5 — Fractions (fraction)' } },
    ], now);
    const byId: Record<string, TopicFacts> = {};
    for (const f of facts) byId[f.nodeId] = f;
    expect(byId.gr5_fractions).toMatchObject({ attempts: 2, accuracy: 0.5, daysSince: 1, recent: [false, true] });
    expect(byId.gr5_fractions.lastAt).toBe('2026-12-30T18:15:00.000Z');
    expect(byId.gr5_decimals).toMatchObject({ attempts: 1, daysSince: 11 });
  });
});
