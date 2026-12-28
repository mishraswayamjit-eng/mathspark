import { describe, expect, it } from 'vitest';
import {
  bandTone,
  nextStepFor,
  pickNextTopic,
  progressByTopicId,
  standingFor,
  standingLine,
  toProgressData,
} from '@/components/topics/topicStanding';

const G4_NUMBERS = { id: 'gr4_numbers', dbTopicId: 'ch01-05' };
const G4_FACTORS = { id: 'gr4_factors', dbTopicId: 'ch06' };
const G4_FRACTIONS = { id: 'gr4_fractions', dbTopicId: 'ch07-08' };
const G5_FRACTIONS = { id: 'gr5_fractions', dbTopicId: 'grade5', subTopicKey: 'fraction' };
const G5_EQUATIONS = { id: 'gr5_equations', dbTopicId: 'grade5', subTopicKey: 'equation' };
const G5_SPEED = { id: 'gr5_speed', dbTopicId: 'grade5', subTopicKey: 'speed' };

describe('topic standing', () => {
  it('reads a grade whose topics have their own records', () => {
    const data = toProgressData({
      topics: [
        { id: 'ch01-05', mastery: 'Mastered', attempted: 20, correct: 19 },
        { id: 'ch06', mastery: 'Practicing', attempted: 10, correct: 6 },
      ],
      nodeTopics: null,
    });
    expect(data.byNodeId).toBeNull();
    expect(standingFor(G4_NUMBERS, data)).toMatchObject({ attempted: 20, pct: 95 });
    expect(standingFor(G4_NUMBERS, data)?.band.id).toBe('mastered');
    expect(standingFor(G4_FACTORS, data)?.band.id).toBe('getting_there');
    // Nothing recorded is "not started", not unknown.
    expect(standingFor(G4_FRACTIONS, data)).toMatchObject({ attempted: 0, pct: 0 });
    expect(standingFor(G4_FRACTIONS, data)?.band.id).toBe('not_started');
  });

  it('reads a keyed grade from the per-topic rows, never from the shared record', () => {
    const data = toProgressData({
      topics: [{ id: 'grade5', mastery: 'Mastered', attempted: 300, correct: 290 }],
      nodeTopics: [
        { id: 'gr5_fractions', attempted: 12, mastery: 0.78 },
        { id: 'gr5_equations', attempted: 0, mastery: 0 },
      ],
    });
    expect(standingFor(G5_FRACTIONS, data)).toMatchObject({ attempted: 12, pct: 78 });
    expect(standingFor(G5_FRACTIONS, data)?.band.id).toBe('strong');
    expect(standingFor(G5_EQUATIONS, data)?.band.id).toBe('not_started');
    // A topic with no row has not been started.
    expect(standingFor(G5_SPEED, data)?.band.id).toBe('not_started');
  });

  it('says nothing when it does not know', () => {
    expect(standingFor(G5_FRACTIONS, null)).toBeNull();
    // A Grade 4 child looking at a Grade 5 topic: no per-topic rows for it.
    const gradeFour = toProgressData({ topics: [{ id: 'grade5', mastery: 'Practicing', attempted: 4, correct: 4 }], nodeTopics: null });
    expect(standingFor(G5_FRACTIONS, gradeFour)).toBeNull();
  });

  it('copes with a broken answer', () => {
    const data = toProgressData({ nodeTopics: [{ id: 'gr5_fractions', attempted: 5, mastery: 7 }] });
    expect(standingFor(G5_FRACTIONS, data)?.pct).toBe(100);
    expect(toProgressData(null)).toEqual({ byTopicId: {}, byNodeId: null });
    expect(progressByTopicId(undefined)).toEqual({});
  });

  it('gives each band a pill colour and a line', () => {
    expect(bandTone('mastered')).toBe('success');
    expect(bandTone('strong')).toBe('strong');
    expect(bandTone('getting_there')).toBe('hint');
    expect(bandTone('keep_practising')).toBe('retry');
    expect(bandTone('not_started')).toBe('neutral');
    const data = toProgressData({ nodeTopics: [{ id: 'gr5_fractions', attempted: 1, mastery: 0.5 }] });
    expect(standingLine(standingFor(G5_FRACTIONS, data)!)).toBe('1 answer so far');
    expect(standingLine(standingFor(G5_SPEED, data)!)).toBe('Not started yet');
  });
});

describe('the topic to do next', () => {
  const nodes = [G5_FRACTIONS, G5_EQUATIONS, G5_SPEED];

  it('is the begun topic that is furthest behind', () => {
    const data = toProgressData({
      nodeTopics: [
        { id: 'gr5_fractions', attempted: 10, mastery: 0.6 },
        { id: 'gr5_equations', attempted: 0, mastery: 0 },
        { id: 'gr5_speed', attempted: 6, mastery: 0.3 },
      ],
    });
    expect(pickNextTopic(nodes, data)).toEqual({ node: G5_SPEED, kind: 'going' });
  });

  it('is the first topic not started when nothing is half done', () => {
    const data = toProgressData({
      nodeTopics: [{ id: 'gr5_fractions', attempted: 20, mastery: 0.95 }],
    });
    expect(pickNextTopic(nodes, data)).toEqual({ node: G5_EQUATIONS, kind: 'start' });
    expect(pickNextTopic(nodes, toProgressData({ nodeTopics: [] }))).toEqual({ node: G5_FRACTIONS, kind: 'start' });
  });

  it('is nothing when every topic is strong, or nothing is known', () => {
    const data = toProgressData({
      nodeTopics: [
        { id: 'gr5_fractions', attempted: 20, mastery: 0.95 },
        { id: 'gr5_equations', attempted: 20, mastery: 0.8 },
        { id: 'gr5_speed', attempted: 20, mastery: 0.9 },
      ],
    });
    expect(pickNextTopic(nodes, data)).toBeNull();
    expect(pickNextTopic(nodes, null)).toBeNull();
  });
});

describe('the next step on a topic page', () => {
  const at = (attempted: number, mastery: number) =>
    standingFor(G5_FRACTIONS, toProgressData({ nodeTopics: [{ id: 'gr5_fractions', attempted, mastery }] }));

  it('is to watch first for a new or hard topic that has something to watch', () => {
    expect(nextStepFor(at(0, 0), true).kind).toBe('watch');
    expect(nextStepFor(at(8, 0.2), true).kind).toBe('watch');
  });

  it('is to practise when there is nothing to watch', () => {
    expect(nextStepFor(at(0, 0), false)).toMatchObject({ kind: 'practise', button: 'Start practising' });
    expect(nextStepFor(at(8, 0.2), false).kind).toBe('practise');
  });

  it('is to practise once the child is under way, and when nothing is known', () => {
    expect(nextStepFor(at(8, 0.6), true).kind).toBe('practise');
    expect(nextStepFor(at(8, 0.8), true).heading).toMatch(/master/);
    expect(nextStepFor(at(8, 0.95), true).button).toBe('Practise again');
    expect(nextStepFor(null, true)).toMatchObject({ kind: 'practise', button: 'Start practising' });
  });

  it('never uses a harsh word', () => {
    for (const s of [at(0, 0), at(8, 0.2), at(8, 0.6), at(8, 0.8), at(8, 0.95), null]) {
      for (const w of [true, false]) {
        const step = nextStepFor(s, w);
        expect(step.heading + ' ' + step.button).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      }
    }
  });
});
