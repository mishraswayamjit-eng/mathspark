import { describe, it, expect, vi, beforeEach } from 'vitest';

const complete = vi.fn();
vi.mock('@/lib/llm/complete', () => ({ complete: (...args: unknown[]) => complete(...args) }));

import { generateSurfacePlan, hasOnlyGivenNumbers, mentionsPapers, staticSurfacePlan, type SurfaceInput } from '../llm/surface';
import { pickContinueTopic } from '../student/homeView';
import type { HomeData } from '../student/homeData';

const INPUT: SurfaceInput = {
  grade: 5,
  studentName: 'Sia',
  priorities: [
    { topicId: 'gr5_placevalue', topicName: 'Numbers & Place Value', priority: 0.67, reason: 'Last practised 20 days ago.' },
    { topicId: 'gr5_fractions', topicName: 'Fractions', priority: 0.6, reason: '2 of your last 5 answers were tricky.' },
    { topicId: 'gr5_area', topicName: 'Area & Perimeter', priority: 0.52, reason: 'New for you.' },
  ],
  readiness: null,
  planActions: ['Practise Numbers & Place Value'],
};

function modelSays(json: object): void {
  complete.mockResolvedValueOnce({ text: JSON.stringify(json) });
}

describe('Feature 5c narration: may re-word, never re-order or add facts', () => {
  beforeEach(() => complete.mockReset());

  it('keeps the engine order whatever order the model returns', async () => {
    modelSays({
      headline: 'Nice work, Sia!',
      narration: 'Place value has waited 20 days, so a quick look today will bring it back.',
      orderedTopicIds: ['gr5_area', 'gr5_fractions', 'gr5_placevalue'],
    });
    const plan = await generateSurfacePlan(INPUT);
    expect(plan.orderedTopicIds).toEqual(['gr5_placevalue', 'gr5_fractions', 'gr5_area']);
    expect(plan.focusTopicId).toBe('gr5_placevalue');
    expect(plan.narration).toBe('Place value has waited 20 days, so a quick look today will bring it back.');
  });

  it('throws away a narration with a number it was not given', async () => {
    modelSays({ headline: 'Go Sia!', narration: 'You have practised place value 12 times this week!' });
    const plan = await generateSurfacePlan(INPUT);
    expect(plan.narration).toBe('Last practised 20 days ago.');
    expect(plan.narration).toBe(staticSurfacePlan(INPUT).narration);
  });

  it('throws away a narration that names exam papers', async () => {
    modelSays({ headline: 'Go Sia!', narration: 'Place value came up in lots of past papers, so a look today will help.' });
    const plan = await generateSurfacePlan(INPUT);
    expect(plan.narration).toBe(staticSurfacePlan(INPUT).narration);
  });

  it('tells the model not to mention past papers', async () => {
    modelSays({ headline: 'Go Sia!', narration: 'A quick look at place value today will bring it back.' });
    await generateSurfacePlan(INPUT);
    const call = complete.mock.calls[0][0] as { system: string };
    expect(call.system).toMatch(/Never mention past papers/);
  });

  it('spots papers in a narration', () => {
    expect(mentionsPapers('It came up in every one of the last 10 IPM papers.')).toBe(true);
    expect(mentionsPapers('A past paper favourite!')).toBe(true);
    expect(mentionsPapers('It is a big topic in IPM-style exams.')).toBe(false);
  });

  it('checks numbers against what was given', () => {
    expect(hasOnlyGivenNumbers('2 of 5 were tricky', 'reason: 2 of your last 5')).toBe(true);
    expect(hasOnlyGivenNumbers('3 of 5 were tricky', 'reason: 2 of your last 5')).toBe(false);
    expect(hasOnlyGivenNumbers('No numbers here.', '')).toBe(true);
  });
});


describe('Home never re-orders by a stored narration plan', () => {
  it('offers the engine\'s first priority even when a stored plan names another topic first', () => {
    const data = {
      topicPriorities: [
        { topicId: 'gr5_placevalue', topicName: 'Numbers & Place Value', emoji: '', priority: 0.67, reason: 'Last practised 20 days ago.', dbTopicId: 'grade5', state: 'practising' },
        { topicId: 'gr5_area', topicName: 'Area & Perimeter', emoji: '', priority: 0.52, reason: 'New for you.', dbTopicId: 'grade5', state: 'new' },
      ],
      surfacePlan: { headline: '', narration: '', orderedTopicIds: ['gr5_area', 'gr5_placevalue'], focusTopicId: 'gr5_area' },
    } as unknown as HomeData;
    const top = pickContinueTopic(data);
    expect(top?.topicId).toBe('gr5_placevalue');
    expect(top?.isNew).toBe(false);
    expect(top?.url).toBe('/practice/grade5?subTopic=place%20value');
  });
});
