import { afterEach, describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import { TOPIC_FAMILIES, topicFamily } from '@/data/topicColors';
import { animatedLine, livingHubData, withCommas } from '@/lib/livingHub';
import { clearLivingAvailabilityMemo, livingAvailability } from '@/lib/livingAvailability';
import { animatedCount } from '@/components/topics/ChapterPicker';

/**
 * The Living Maths home's data (src/lib/livingHub.ts) and the chapter row's marker:
 * every Grade 5 topic with scenes, in the five families, each with a real lesson to watch.
 */

const saved = process.env.LIVING_MATHS;

afterEach(() => {
  if (saved === undefined) delete process.env.LIVING_MATHS;
  else process.env.LIVING_MATHS = saved;
  clearLivingAvailabilityMemo();
});

describe('Living Maths home data', () => {
  it('lists every Grade 5 topic once, grouped by its family, in the five families', () => {
    delete process.env.LIVING_MATHS;
    clearLivingAvailabilityMemo();
    const data = livingHubData(livingAvailability());
    expect(data).not.toBeNull();
    if (!data) return;
    expect(data.families.map((f) => f.family).sort()).toEqual([...TOPIC_FAMILIES].sort());
    const ids = data.families.flatMap((f) => f.topics.map((t) => t.nodeId));
    expect([...ids].sort()).toEqual(getTopicsForGrade(5).map((t) => t.id).sort());
    for (const f of data.families) {
      for (const t of f.topics) {
        expect(topicFamily(t.nodeId)).toBe(f.family);
        expect(t.served).toBeGreaterThan(0);
        expect(t.practiceHref).toMatch(/^\/practice\/grade5\?subTopic=/);
      }
    }
    expect(data.served).toBe(data.families.reduce((a, f) => a + f.topics.reduce((b, t) => b + t.served, 0), 0));
  });

  it('gives every topic a real lesson of its own to watch', () => {
    const data = livingHubData(livingAvailability());
    for (const f of data ? data.families : []) {
      for (const t of f.topics) {
        expect(t.lessons.length, t.nodeId).toBeGreaterThan(0);
        for (const l of t.lessons) expect(l.node).toBe(t.nodeId);
      }
    }
  });

  it('is empty when Living Maths is switched off', () => {
    process.env.LIVING_MATHS = 'off';
    clearLivingAvailabilityMemo();
    expect(livingHubData(livingAvailability())).toBeNull();
  });

  it('writes counts the way a child reads them', () => {
    expect(withCommas(7)).toBe('7');
    expect(withCommas(284)).toBe('284');
    expect(withCommas(2033)).toBe('2,033');
    expect(withCommas(123456)).toBe('1,23,456');
    expect(animatedLine(1)).toBe('1 question with an animated explanation');
    expect(animatedLine(2844)).toBe('2,844 questions with an animated explanation');
  });

  it('a chapter row never claims more than its own questions', () => {
    expect(animatedCount(24, 18)).toBe('18 with an animated explanation');
    expect(animatedCount(24, 24)).toBe('All with an animated explanation');
    expect(animatedCount(10, 12)).toBe('All with an animated explanation');
    expect(animatedCount(1, 1)).toBe('1 with an animated explanation');
    expect(animatedCount(24, 0)).toBeNull();
    expect(animatedCount(24, undefined)).toBeNull();
  });
});
