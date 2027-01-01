import { describe, expect, it } from 'vitest';
import {
  computeExamReady,
  examTopicState,
  FULL_COUNT_ANSWERS,
  NEXT_TOPICS,
  READINESS_BANDS,
  readinessBand,
  readinessSteps,
  type ExamTopic,
  type ExamTopicInput,
} from './model';
import {
  buildExamReadyView,
  EXAM_READY_GRADES,
  examReadyFrom,
  examReadyOffered,
  isExamReadyOn,
} from './index';
import * as copy from './copy';
import { getTopicsForGrade } from '@/data/topicTree';
import { examWeightOf } from '@/lib/brain/examWeight';

function topic(id: string, weight: number, attempted = 0, correct = 0, hasQuestions = true): ExamTopicInput {
  return { id, name: id.toUpperCase(), attempted, correct, weight, hasQuestions };
}

describe('computeExamReady', () => {
  it('a new child: 0, not started, the heaviest topics first', () => {
    const r = computeExamReady([topic('a', 1), topic('b', 3), topic('c', 2), topic('d', 0.5)]);
    expect(r.readiness).toBe(0);
    expect(r.started).toBe(false);
    expect(r.counts).toEqual({ strong: 0, getting_there: 0, not_started: 4 });
    expect(r.next.map((t) => t.id)).toEqual(['b', 'c', 'a']);
    expect(r.next).toHaveLength(NEXT_TOPICS);
    expect(r.topics.map((t) => t.id)).toEqual(['b', 'c', 'a', 'd']);
  });

  it('shares add up to 1 whatever the scale of the weights', () => {
    const r = computeExamReady([topic('a', 10), topic('b', 30), topic('c', 60)]);
    const sum = r.topics.reduce((s, t) => s + t.share, 0);
    expect(sum).toBeCloseTo(1, 10);
    expect(r.topics[0]).toMatchObject({ id: 'c', share: 0.6 });
  });

  it('everything fully known: 100, all Strong, nothing left to list', () => {
    const r = computeExamReady([topic('a', 1, 10, 10), topic('b', 2, 20, 20), topic('c', 3, 12, 12)]);
    expect(r.readiness).toBe(100);
    expect(r.counts).toEqual({ strong: 3, getting_there: 0, not_started: 0 });
    expect(r.next).toEqual([]);
  });

  it('a topic with no questions is never counted and never recommended', () => {
    const inputs = [topic('big', 10, 0, 0, false), topic('a', 1), topic('b', 1, 10, 5)];
    const r = computeExamReady(inputs);
    expect(r.topics.map((t) => t.id)).not.toContain('big');
    expect(r.next.map((t) => t.id)).not.toContain('big');
    // The two topics left share the paper: b is half known over half the paper.
    expect(r.readiness).toBe(25);
    expect(r.counts.not_started).toBe(1);
  });

  it('zero or missing weights are not exam topics', () => {
    const r = computeExamReady([topic('extra', 0, 10, 10), topic('bad', Number.NaN), topic('a', 1)]);
    expect(r.topics.map((t) => t.id)).toEqual(['a']);
  });

  it('nothing in scope: 0 and empty lists', () => {
    const r = computeExamReady([topic('a', 1, 5, 5, false)]);
    expect(r).toMatchObject({ readiness: 0, started: false, topics: [], next: [] });
  });

  it('ties: equal gain goes to the bigger share, then the node id', () => {
    // Same weight and same answers: by id.
    const same = computeExamReady([topic('c', 1), topic('a', 1), topic('d', 1), topic('b', 1)]);
    expect(same.next.map((t) => t.id)).toEqual(['a', 'b', 'c']);

    // Equal gain, different shares: the bigger share first.
    const mixed = computeExamReady([
      topic('small', 1), // share 1/3, gap 1: gain 1/3
      topic('big', 2, 10, 5), // share 2/3, known 0.5: gain 1/3
    ]);
    expect(mixed.next.map((t) => t.id)).toEqual(['big', 'small']);
  });

  it('a few answers count for part of a topic (one lucky answer is a tenth)', () => {
    const r = computeExamReady([topic('a', 1, 1, 1)]);
    const a = r.topics[0];
    expect(a.known).toBeCloseTo(1 / FULL_COUNT_ANSWERS, 10);
    expect(r.readiness).toBe(10);
    expect(r.started).toBe(true);
  });

  it('floors the figure: 100 only when every topic is fully known', () => {
    // 99 topics fully known and one at 9 of 10: 99.9.
    const inputs = Array.from({ length: 99 }, (_, i) => topic(`t${i}`, 1, 10, 10));
    inputs.push(topic('last', 1, 10, 9));
    const r = computeExamReady(inputs);
    expect(r.readiness).toBe(99);
    expect(r.next.map((t) => t.id)).toEqual(['last']);
  });

  it('a big gap on a heavy topic beats a small topic never tried', () => {
    const r = computeExamReady([topic('heavy', 5, 10, 3), topic('light', 1)]);
    expect(r.next[0].id).toBe('heavy');
  });

  it('cleans odd counts (more right than tried, negatives, fractions)', () => {
    const r = computeExamReady([topic('a', 1, 4, 9), topic('b', 1, -3, -1), topic('c', 1, 9.6, 4.4)]);
    const byId = Object.fromEntries(r.topics.map((t) => [t.id, t]));
    expect(byId.a).toMatchObject({ attempted: 4, correct: 4, pct: 100 });
    expect(byId.b).toMatchObject({ attempted: 0, correct: 0, state: 'not_started' });
    expect(byId.c).toMatchObject({ attempted: 10, correct: 4 });
    expect(r.readiness).toBeGreaterThanOrEqual(0);
    expect(r.readiness).toBeLessThanOrEqual(100);
  });

  it('is deterministic: the same input in another order gives the same result', () => {
    const inputs = [topic('a', 2, 10, 7), topic('b', 1, 3, 1), topic('c', 2), topic('d', 1, 12, 12), topic('e', 3, 6, 2)];
    const one = computeExamReady(inputs);
    const two = computeExamReady(inputs.slice().reverse());
    expect(two).toEqual(one);
  });
});

describe('examTopicState (the Progress page bands, folded into three)', () => {
  it('maps the bands', () => {
    expect(examTopicState(0, 0)).toBe('not_started');
    expect(examTopicState(10, 10)).toBe('strong'); // Mastered
    expect(examTopicState(3, 3)).toBe('strong'); // too few for Mastered: Strong
    expect(examTopicState(10, 8)).toBe('strong');
    expect(examTopicState(10, 6)).toBe('getting_there');
    expect(examTopicState(10, 2)).toBe('getting_there'); // Keep practising
  });
});

describe('readiness bands', () => {
  it('has kind bands at 40, 60, 75 and 90', () => {
    expect(readinessBand(0)).toBe('getting_started');
    expect(readinessBand(39)).toBe('getting_started');
    expect(readinessBand(40)).toBe('building_up');
    expect(readinessBand(60)).toBe('on_track');
    expect(readinessBand(75)).toBe('nearly_there');
    expect(readinessBand(90)).toBe('exam_ready');
    expect(readinessBand(100)).toBe('exam_ready');
  });

  it('always fills at least one step of the meter', () => {
    expect(READINESS_BANDS.map(readinessSteps)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('buildExamReadyView', () => {
  const grade5 = getTopicsForGrade(5);
  const rows = grade5.map((n) => ({ id: n.id, name: n.name, attempted: 0, correct: 0 }));
  const all = new Set(grade5.map((n) => n.id));

  it('uses Home’s exam weights: every Grade 5 exam topic, never an extra one', () => {
    const view = buildExamReadyView(rows, all);
    if (!view || view.status !== 'ready') throw new Error('expected a view');
    const exam = grade5.filter((n) => n.extra !== true);
    expect(view.total).toBe(exam.length);
    expect(view.started).toBe(false);
    // A new child starts with the three heaviest topics by Home's table.
    const heaviest = exam
      .map((n) => ({ id: n.id, w: examWeightOf(n.id) }))
      .sort((a, b) => (b.w - a.w) || (a.id < b.id ? -1 : 1))
      .slice(0, 3)
      .map((x) => x.id);
    expect(view.next.map((t) => t.id)).toEqual(heaviest);
    view.next.forEach((t) => expect(t.href).toBe(`/topic/${t.id}`));
    expect(view.next.some((t) => grade5.find((n) => n.id === t.id)?.extra)).toBe(false);
  });

  it('never recommends a topic with no questions', () => {
    const first = buildExamReadyView(rows, all);
    if (!first || first.status !== 'ready') throw new Error('expected a view');
    const top = first.next[0].id;
    const without = new Set(all);
    without.delete(top);
    const view = buildExamReadyView(rows, without);
    if (!view || view.status !== 'ready') throw new Error('expected a view');
    expect(view.next.map((t) => t.id)).not.toContain(top);
    expect(view.total).toBe(first.total - 1);
  });

  it('lists Strong topics heaviest first', () => {
    const strongRows = rows.map((r) => (r.id === 'gr5_fractions' || r.id === 'gr5_equations' ? { ...r, attempted: 12, correct: 12 } : r));
    const view = buildExamReadyView(strongRows, all);
    if (!view || view.status !== 'ready') throw new Error('expected a view');
    expect(view.strong.map((t) => t.id).sort()).toEqual(['gr5_equations', 'gr5_fractions']);
    expect(view.strong[0].share).toBeGreaterThanOrEqual(view.strong[1].share);
    expect(view.started).toBe(true);
    expect(view.readiness).toBeGreaterThan(0);
  });

  it('unavailable when the topics with questions could not be read; null with nothing to show', () => {
    expect(buildExamReadyView(rows, null)).toEqual({ status: 'unavailable' });
    expect(buildExamReadyView(null, all)).toBeNull();
    expect(buildExamReadyView([], all)).toBeNull();
    expect(buildExamReadyView(rows, new Set())).toBeNull();
  });

  it('reads back from an API reply', () => {
    const view = buildExamReadyView(rows, all);
    expect(examReadyFrom(JSON.parse(JSON.stringify(view)))).toEqual(view);
    expect(examReadyFrom({ status: 'unavailable' })).toEqual({ status: 'unavailable' });
    expect(examReadyFrom(null)).toBeNull();
    expect(examReadyFrom({ status: 'ready' })).toBeNull();
    expect(examReadyFrom('ready')).toBeNull();
  });
});

describe('the switch', () => {
  it('is on unless set to off, false, 0 or no', () => {
    expect(isExamReadyOn({})).toBe(true);
    expect(isExamReadyOn({ EXAM_READY: 'on' })).toBe(true);
    expect(isExamReadyOn({ EXAM_READY: '' })).toBe(true);
    ['off', 'OFF ', 'false', '0', 'no'].forEach((v) => expect(isExamReadyOn({ EXAM_READY: v })).toBe(false));
  });

  it('offers the view to Grade 5 only for now', () => {
    expect(EXAM_READY_GRADES).toEqual([5]);
    expect(examReadyOffered(5, {})).toBe(true);
    expect(examReadyOffered(4, {})).toBe(false);
    expect(examReadyOffered(5, { EXAM_READY: 'off' })).toBe(false);
  });
});

describe('the words', () => {
  const FORBIDDEN = /\b(wrong|incorrect|fail(ed|ing)?|error)\b|past[- ]?papers?|previous year/i;

  function sample(over: Partial<ExamTopic>): ExamTopic {
    return { id: 'gr5_fractions', name: 'Fractions', attempted: 0, correct: 0, pct: 0, state: 'not_started', share: 0.07, known: 0, gain: 0.07, ...over };
  }
  const topics = [
    sample({}),
    sample({ attempted: 4, correct: 1, pct: 25, state: 'getting_there' }),
    sample({ attempted: 12, correct: 5, pct: 42, state: 'getting_there' }),
    sample({ attempted: 20, correct: 19, pct: 95, state: 'strong' }),
  ];

  function everyLine(): string[] {
    const lines: string[] = [];
    Object.values(copy).forEach((v) => {
      if (typeof v === 'string') lines.push(v);
      else if (v && typeof v === 'object') Object.values(v).forEach((x) => { if (typeof x === 'string') lines.push(x); });
    });
    topics.forEach((t) => { lines.push(copy.childReason(t), copy.parentReason(t)); });
    [false, true].forEach((started) => {
      [0, 1, 3].forEach((n) => lines.push(copy.childNextHeading(started, n)));
    });
    lines.push(
      copy.childCelebration({ started: false, strongNames: [], startedCount: 0, total: 21 }),
      copy.childCelebration({ started: true, strongNames: [], startedCount: 1, total: 21 }),
      copy.childCelebration({ started: true, strongNames: ['A', 'B', 'C', 'D', 'E'], startedCount: 6, total: 21 }),
      copy.childCelebration({ started: true, strongNames: ['A'], startedCount: 1, total: 1 }),
      copy.parentExplainer('Aanya', 21),
      copy.parentNotStarted('Aanya'),
      copy.parentCounts({ strong: 2, getting_there: 3, not_started: 16 }),
      copy.parentScore(0),
      copy.parentStrongLine(['Fractions', 'Equations']),
    );
    return lines;
  }

  it('never say Wrong, Incorrect, Failed or Error, and never name past papers', () => {
    const lines = everyLine();
    expect(lines.length).toBeGreaterThan(30);
    lines.forEach((line) => expect(line).not.toMatch(FORBIDDEN));
  });

  it('celebrates strengths first and lists names kindly', () => {
    expect(copy.childCelebration({ started: true, strongNames: ['Fractions', 'Equations'], startedCount: 4, total: 21 }))
      .toBe('You are Strong in 2 exam topics: Fractions and Equations. Brilliant!');
    expect(copy.nameList(['A', 'B', 'C', 'D', 'E'])).toBe('A, B, C and 2 more');
    expect(copy.nameList(['A', 'B', 'C'])).toBe('A, B and C');
  });

  it('the parent line gives the topic’s share of the figure and the plain counts', () => {
    expect(copy.parentReason(sample({}))).toBe('Counts for about 7% of the figure. Not started yet.');
    expect(copy.parentReason(sample({ attempted: 12, correct: 5, pct: 42 }))).toBe('Counts for about 7% of the figure. 5 of 12 right (42%).');
    expect(copy.sharePct(0.001)).toBe(1);
  });
});
