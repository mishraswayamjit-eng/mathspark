import { describe, it, expect } from 'vitest';
import { BANK_TOPIC_IDS, resolveTopicId } from '../../../scripts/bank/bankRows.mjs';
import { TOPIC_ORDER } from '@/lib/sharedUtils';
import { TOPIC_TREE } from '@/data/topicTree';
import {
  TOPIC_FAMILIES,
  TOPIC_FAMILY,
  getTopicColor,
  hasTopicFamily,
  topicClasses,
  topicFamily,
  topicFamilyClasses,
} from '@/data/topicColors';
import config from '../../../tailwind.config';

// Every topic id the app shows must have a Notebook family (plan section 5.3),
// so no screen falls back to the generic colour by accident.

const BARE_CHAPTER_IDS = ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch07', 'ch08', 'ch09', 'ch10'];

const KNOWN_IDS = Array.from(
  new Set<string>([
    ...BANK_TOPIC_IDS,
    ...TOPIC_ORDER,
    ...BARE_CHAPTER_IDS,
    ...TOPIC_TREE.map((t) => t.id),
    ...TOPIC_TREE.map((t) => t.dbTopicId),
  ]),
);

describe('topicFamily', () => {
  it('maps every known topic id explicitly (none unmapped)', () => {
    const unmapped = KNOWN_IDS.filter((id) => !hasTopicFamily(id));
    expect(unmapped).toEqual([]);
  });

  it('only uses the five families', () => {
    for (const id of KNOWN_IDS) expect(TOPIC_FAMILIES).toContain(topicFamily(id));
    for (const family of Object.values(TOPIC_FAMILY)) expect(TOPIC_FAMILIES).toContain(family);
  });

  it('gives a bare chapter id the family of the chapter range it belongs to', () => {
    for (const bare of BARE_CHAPTER_IDS) {
      expect(topicFamily(bare)).toBe(topicFamily(resolveTopicId(`Q_${bare.toUpperCase()}_001`, bare)));
    }
  });

  it('follows the approved table', () => {
    expect(topicFamily('ch07-08')).toBe('parts');
    expect(topicFamily('gr5_fractions')).toBe('parts');
    expect(topicFamily('gr5_percentage')).toBe('parts');
    expect(topicFamily('gr5_profitloss')).toBe('parts');
    expect(topicFamily('gr5_interest')).toBe('parts');
    expect(topicFamily('ch13')).toBe('algebra');
    expect(topicFamily('gr5_equations')).toBe('algebra');
    expect(topicFamily('ch16')).toBe('algebra');
    expect(topicFamily('gr5_bodmas')).toBe('algebra');
    expect(topicFamily('gr5_integers')).toBe('algebra');
    expect(topicFamily('ch15')).toBe('algebra');
    expect(topicFamily('ch01-05')).toBe('number');
    expect(topicFamily('gr5_operations1')).toBe('number');
    expect(topicFamily('gr5_operations2')).toBe('number');
    expect(topicFamily('ch11')).toBe('number');
    expect(topicFamily('ch12')).toBe('number');
    expect(topicFamily('gr5_squares')).toBe('number');
    expect(topicFamily('gr5_variation')).toBe('comparing');
    expect(topicFamily('gr5_speed')).toBe('comparing');
    expect(topicFamily('gr5_hcflcm')).toBe('comparing');
    expect(topicFamily('gr5_divisibility')).toBe('comparing');
    expect(topicFamily('gr4_ages')).toBe('comparing');
    expect(topicFamily('ch18')).toBe('shape');
    expect(topicFamily('ch19')).toBe('shape');
    expect(topicFamily('ch20')).toBe('shape');
    expect(topicFamily('ch21')).toBe('shape');
    expect(topicFamily('ch17')).toBe('shape');
    expect(topicFamily('dh')).toBe('shape');
  });

  it('gives a generic grade pool and an unknown id the generic family', () => {
    expect(topicFamily('grade5')).toBe('number');
    expect(hasTopicFamily('gr5_no_such_topic')).toBe(false);
    expect(topicFamily('gr5_no_such_topic')).toBe('number');
  });
});

describe('topic family class names', () => {
  const colors = (config.theme?.extend?.colors ?? {}) as Record<string, unknown>;

  it('are whole class names for colours Tailwind defines', () => {
    for (const family of TOPIC_FAMILIES) {
      const c = topicFamilyClasses(family);
      const entry = colors[`topic-${family}`] as Record<string, string> | undefined;
      expect(entry, `tailwind colour topic-${family}`).toBeDefined();
      expect(entry && entry.DEFAULT && entry.deep && entry.wash).toBeTruthy();
      expect(c.bg).toBe(`bg-topic-${family}`);
      expect(c.bgDeep).toBe(`bg-topic-${family}-deep`);
      expect(c.bgWash).toBe(`bg-topic-${family}-wash`);
      expect(c.textDeep).toBe(`text-topic-${family}-deep`);
      expect(c.scope).toBe(`t-${family}`);
      for (const cls of Object.values(c)) expect(cls).toContain(family);
    }
  });

  it('follow the topic id', () => {
    expect(topicClasses('gr5_fractions')).toBe(topicFamilyClasses('parts'));
    expect(topicClasses('ch18').textDeep).toBe('text-topic-shape-deep');
  });

  it('leave the older colour helper working', () => {
    expect(getTopicColor('Fractions')).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });
});
