import { describe, expect, it } from 'vitest';
import { buildStops, nextStop, STOP_STATE_LABEL, type StopLink, type StopsInput } from './stops';
import { masteryBand } from '@/lib/masteryBand';
import type { TopicStanding } from '@/components/topics/topicStanding';

const link = (kind: string, href = `/${kind}`): StopLink => ({ kind, href, title: kind, sub: '' });

const standing = (attempted: number, pct: number): TopicStanding => ({
  attempted,
  pct,
  band: masteryBand(pct, attempted > 0),
});

const PRACTICE = { href: '/practice/grade5?subTopic=fraction', line: 'Warm-up → Build → Challenge' };

const FULL: StopsInput = {
  watch: [link('living', '/learn/living/q1?from=topic'), link('lesson'), link('examples'), link('stories')],
  do: [link('hands-on'), link('trainer'), link('drill'), link('flashcards'), link('trick')],
  practice: PRACTICE,
  standing: null,
};

describe('the stops on a topic page', () => {
  it('are watch, practise, check, in that order, numbered from 1', () => {
    const stops = buildStops(FULL);
    expect(stops.map((s) => s.id)).toEqual(['watch', 'practise', 'check']);
    expect(stops.map((s) => s.number)).toEqual([1, 2, 3]);
    expect(stops.map((s) => s.title)).toEqual(['Watch and learn', 'Practise it', 'Check it']);
  });

  it('put every link in exactly one stop, Practise first in its stop', () => {
    const stops = buildStops(FULL);
    expect(stops[0].links.map((l) => l.kind)).toEqual(['living', 'lesson', 'examples', 'stories']);
    expect(stops[1].links.map((l) => l.kind)).toEqual(['practise', 'hands-on', 'trainer', 'trick']);
    expect(stops[2].links.map((l) => l.kind)).toEqual(['drill', 'flashcards']);
    const all = stops.flatMap((s) => s.links.map((l) => l.href));
    expect(all).toHaveLength(FULL.watch.length + FULL.do.length + 1);
    expect(new Set(all).size).toBe(all.length);
  });

  it('keep every link as it was, and lead to their first link', () => {
    const stops = buildStops(FULL);
    expect(stops[0].href).toBe('/learn/living/q1?from=topic');
    expect(stops[1].href).toBe(PRACTICE.href);
    expect(stops[1].links[0]).toEqual({ kind: 'practise', href: PRACTICE.href, title: 'Practise', sub: PRACTICE.line });
    expect(stops[2].href).toBe('/drill');
    expect(stops[0].links).toEqual(FULL.watch);
  });

  it('leave out a stop with nothing in it, but never Practise', () => {
    const only = buildStops({ watch: [], do: [], practice: PRACTICE, standing: null });
    expect(only.map((s) => s.id)).toEqual(['practise']);
    expect(only[0].number).toBe(1);

    const noCheck = buildStops({ ...FULL, do: [link('trick')] });
    expect(noCheck.map((s) => s.id)).toEqual(['watch', 'practise']);

    const noWatch = buildStops({ ...FULL, watch: [] });
    expect(noWatch.map((s) => [s.id, s.number])).toEqual([['practise', 1], ['check', 2]]);
  });
});

describe('the state of each stop', () => {
  const states = (input: Partial<StopsInput>) =>
    buildStops({ ...FULL, ...input }).map((s) => `${s.id}:${s.state}`);

  it('shows nothing as next or done while progress is arriving', () => {
    expect(states({ pending: true, standing: standing(20, 95) })).toEqual(['watch:later', 'practise:later', 'check:later']);
  });

  it('points a new child at watching first, when there is something to watch', () => {
    expect(states({ standing: standing(0, 0) })).toEqual(['watch:next', 'practise:later', 'check:later']);
  });

  it('points a child finding it hard back at watching', () => {
    expect(states({ standing: standing(10, 30) })).toEqual(['watch:next', 'practise:later', 'check:later']);
  });

  it('points at practising when there is nothing to watch', () => {
    expect(states({ watch: [], standing: standing(0, 0) })).toEqual(['practise:next', 'check:later']);
  });

  it('points at practising once the child is under way, or when nothing is known', () => {
    expect(states({ standing: standing(10, 60) })).toEqual(['watch:later', 'practise:next', 'check:later']);
    expect(states({ standing: standing(10, 80) })).toEqual(['watch:later', 'practise:next', 'check:later']);
    expect(states({ standing: null })).toEqual(['watch:later', 'practise:next', 'check:later']);
  });

  it('marks Practise done only when the topic is mastered, and claims nothing else', () => {
    expect(states({ standing: standing(20, 95) })).toEqual(['watch:later', 'practise:done', 'check:later']);
    // Watching, drills and flashcards are never shown as done: nothing loaded records them.
    for (const s of [standing(0, 0), standing(10, 30), standing(10, 60), standing(10, 80), standing(20, 95), null]) {
      const stops = buildStops({ ...FULL, standing: s });
      expect(stops.filter((x) => x.id !== 'practise').every((x) => x.state !== 'done')).toBe(true);
    }
  });

  it('has at most one next stop, and it matches the standing card', () => {
    for (const s of [standing(0, 0), standing(10, 30), standing(10, 60), standing(20, 95), null]) {
      const stops = buildStops({ ...FULL, standing: s });
      expect(stops.filter((x) => x.state === 'next').length).toBeLessThanOrEqual(1);
    }
    expect(nextStop(buildStops({ ...FULL, standing: standing(0, 0) }))?.href).toBe(FULL.watch[0].href);
    expect(nextStop(buildStops({ ...FULL, standing: standing(10, 60) }))?.href).toBe(PRACTICE.href);
    expect(nextStop(buildStops({ ...FULL, standing: standing(20, 95) }))).toBeNull();
  });

  it('uses kind words only', () => {
    const words = Object.values(STOP_STATE_LABEL).join(' ') + ' ' + buildStops(FULL).map((s) => `${s.title} ${s.line}`).join(' ');
    expect(words).not.toMatch(/\b(wrong|incorrect|failed|error|locked)\b/i);
  });
});
