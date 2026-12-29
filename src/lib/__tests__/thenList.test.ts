import { describe, expect, it } from 'vitest';
import { buildThenList, DAILY_CHALLENGE_HREF, THEN_LIST_MAX } from '@/lib/student/thenList';
import type { PlanRow, ThenPrimary } from '@/lib/student/thenList';
import type { NextAction } from '@/lib/brain/nextAction';

function action(over: Partial<NextAction> & { id: string }): NextAction {
  return {
    ruleId: 'r',
    actionType: 'practice',
    title: `Do ${over.id}`,
    reason: 'Because',
    href: `/practice/${over.id}`,
    minutes: 5,
    ...over,
  };
}

function plan(over: Partial<PlanRow> & { id: string }): PlanRow {
  return {
    action: `Plan ${over.id}`,
    type: 'practice',
    targetUrl: `/practice/${over.id}`,
    reason: 'Plan reason',
    estimatedMins: 10,
    ...over,
  };
}

const PRIMARY: ThenPrimary = { href: '/learn/lesson/fractions', topicId: 'gr5_fractions', kind: 'lesson' };

describe('buildThenList', () => {
  it('puts the other actions first, then the plan', () => {
    const items = buildThenList(
      PRIMARY,
      [action({ id: 'a1', nodeId: 'gr5_decimals' })],
      [plan({ id: 'practice:gr5_angles', topicId: 'gr5_angles' })],
    );
    expect(items.map((i) => i.id)).toEqual(['a1', 'practice:gr5_angles']);
    expect(items[0].title).toBe('Do a1');
    expect(items[1].title).toBe('Plan practice:gr5_angles');
  });

  it('never holds more than the limit', () => {
    const items = buildThenList(
      PRIMARY,
      [action({ id: 'a1', nodeId: 't1' }), action({ id: 'a2', nodeId: 't2' })],
      [plan({ id: 'p1', topicId: 't3' }), plan({ id: 'p2', topicId: 't4' }), plan({ id: 'p3', topicId: 't5' })],
    );
    expect(items).toHaveLength(THEN_LIST_MAX);
    expect(items.map((i) => i.id)).toEqual(['a1', 'a2', 'p1']);
    expect(buildThenList(PRIMARY, [action({ id: 'a1', nodeId: 't1' })], [plan({ id: 'p1', topicId: 't3' })], 1)).toHaveLength(1);
  });

  it('leaves out a plan row about the topic "Next up" already offers', () => {
    const items = buildThenList(PRIMARY, [], [
      plan({ id: 'practice:gr5_fractions', topicId: 'gr5_fractions', targetUrl: '/practice/grade5?subTopic=fractions' }),
      plan({ id: 'practice:gr5_time', topicId: 'gr5_time' }),
    ]);
    expect(items.map((i) => i.id)).toEqual(['practice:gr5_time']);
  });

  it('keeps one row per topic across actions and the plan', () => {
    const items = buildThenList(
      PRIMARY,
      [action({ id: 'a1', nodeId: 'gr5_decimals', actionType: 'drill', href: '/drill/decimals' })],
      [plan({ id: 'practice:gr5_decimals', topicId: 'gr5_decimals' })],
    );
    expect(items.map((i) => i.id)).toEqual(['a1']);
  });

  it('leaves out a row that opens the same page as one already offered', () => {
    const items = buildThenList(
      { href: '/practice/ch11' },
      [action({ id: 'a1', href: '/practice/ch11' })],
      [plan({ id: 'p1', targetUrl: '/practice/ch11' }), plan({ id: 'p2', targetUrl: '/practice/ch12' })],
    );
    expect(items.map((i) => i.id)).toEqual(['p2']);
  });

  it('offers a test or the cards only once', () => {
    const items = buildThenList(
      PRIMARY,
      [
        action({ id: 'mock1', actionType: 'mock', href: '/test?type=quick' }),
        action({ id: 'cards1', actionType: 'flashcards', href: '/flashcards' }),
      ],
      [
        plan({ id: 'plan_mock', type: 'mock', targetUrl: '/test' }),
        plan({ id: 'plan_cards', type: 'flashcards', targetUrl: '/flashcards?due=1' }),
        plan({ id: 'plan_explore', type: 'explore', targetUrl: '/chapters' }),
      ],
    );
    expect(items.map((i) => i.id)).toEqual(['mock1', 'cards1', 'plan_explore']);
  });

  it('does not repeat a test that "Next up" is already offering', () => {
    const items = buildThenList(
      { href: '/test', kind: 'mock' },
      [],
      [plan({ id: 'plan_mock', type: 'mock', targetUrl: '/test?from=plan' })],
    );
    expect(items).toEqual([]);
  });

  it('never lists the Daily Challenge, which has its own row', () => {
    const items = buildThenList(
      null,
      [action({ id: 'daily', href: DAILY_CHALLENGE_HREF })],
      [plan({ id: 'p_daily', targetUrl: `${DAILY_CHALLENGE_HREF}?from=plan` }), plan({ id: 'p1' })],
    );
    expect(items.map((i) => i.id)).toEqual(['p1']);
  });

  it('carries what is needed to record a taken action, and nothing for plan rows', () => {
    const items = buildThenList(
      null,
      [action({ id: 'a1', ruleId: 'weak_topic', actionType: 'drill', nodeId: 'gr5_time', refId: 'd7' })],
      [plan({ id: 'p1', topicId: 'gr5_angles' })],
    );
    expect(items[0].record).toEqual({ actionType: 'drill', ruleId: 'weak_topic', nodeId: 'gr5_time', refId: 'd7' });
    expect(items[0].emoji).toBe('🎯');
    expect(items[1].record).toBeUndefined();
  });

  it('carries layout data: a drawn icon per row and the topic it is about', () => {
    const items = buildThenList(
      null,
      [action({ id: 'a1', actionType: 'drill', nodeId: 'gr5_time' }), action({ id: 'a2', actionType: 'mock', href: '/test' })],
      [plan({ id: 'p1', type: 'explore', topicId: 'gr5_angles' }), plan({ id: 'p2', type: 'unknown', targetUrl: '/x' })],
      4,
    );
    expect(items.map((i) => i.icon)).toEqual(['target', 'paper', 'search', 'rocket']);
    expect(items.map((i) => i.topicId)).toEqual(['gr5_time', undefined, 'gr5_angles', undefined]);
  });

  it('skips a plan row with no words, and drops a doubled id', () => {
    const items = buildThenList(
      null,
      [action({ id: 'a1', nodeId: 't1' }), action({ id: 'a1', nodeId: 't9', href: '/x' })],
      [plan({ id: 'p0', action: '' }), plan({ id: 'p1' })],
    );
    expect(items.map((i) => i.id)).toEqual(['a1', 'p1']);
  });

  it('shows 0 minutes when the time is not known', () => {
    const items = buildThenList(null, [action({ id: 'a1', minutes: undefined })], [plan({ id: 'p1', estimatedMins: 0 })]);
    expect(items.map((i) => i.minutes)).toEqual([0, 0]);
  });

  it('is empty when there is nothing to add', () => {
    expect(buildThenList(PRIMARY, [], [])).toEqual([]);
  });
});
