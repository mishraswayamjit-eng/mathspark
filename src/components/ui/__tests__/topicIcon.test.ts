import { describe, expect, it } from 'vitest';
import { BANK_TOPIC_IDS } from '../../../../scripts/bank/bankRows.mjs';
import { TOPIC_ORDER } from '@/lib/sharedUtils';
import { TOPIC_TREE } from '@/data/topicTree';
import { ICON_NAMES } from '@/components/ui/icons/paths';
import { DEFAULT_TOPIC_ICON, topicIconName } from '@/components/ui/topicIcon';

const names = new Set<string>(ICON_NAMES);

describe('topicIconName', () => {
  it('gives every bank topic and chapter its own drawn icon, never the default', () => {
    for (const id of [...BANK_TOPIC_IDS, ...TOPIC_ORDER]) {
      const icon = topicIconName(id);
      expect(names.has(icon), id).toBe(true);
      expect(icon, id).not.toBe(DEFAULT_TOPIC_ICON);
    }
  });

  it('gives every topic-tree node a drawn icon, never the default', () => {
    for (const node of TOPIC_TREE) {
      const icon = topicIconName(node.id);
      expect(names.has(icon), node.id).toBe(true);
      expect(icon, node.id).not.toBe(DEFAULT_TOPIC_ICON);
    }
  });

  it('maps the chapters as the plan says', () => {
    expect(topicIconName('ch01-05')).toBe('place-value');
    expect(topicIconName('ch07-08')).toBe('fractions');
    expect(topicIconName('ch09-10')).toBe('bodmas');
    expect(topicIconName('ch14')).toBe('equations');
    expect(topicIconName('ch17')).toBe('time');
    expect(topicIconName('dh')).toBe('data');
    expect(topicIconName('grade5')).toBe('paper');
  });

  it('reads node ids by their topic word, across grades and hand-made lessons', () => {
    expect(topicIconName('gr5_fractions')).toBe('fractions');
    expect(topicIconName('gr4_fractions')).toBe('fractions');
    expect(topicIconName('gr4_circle_hand2')).toBe('circle');
    expect(topicIconName('gr5_hcflcm')).toBe('hcf-lcm');
    expect(topicIconName('gr5_variation')).toBe('ratio');
    expect(topicIconName('gr5_operations1')).toBe('add-subtract');
    expect(topicIconName('gr5_operations2')).toBe('multiply-divide');
    expect(topicIconName('gr4_operations')).toBe('bodmas');
    expect(topicIconName('gr5_speed')).toBe('speed');
  });

  it('maps the bare chapter pool ids the bank remaps', () => {
    expect(topicIconName('ch03')).toBe('place-value');
    expect(topicIconName('ch08')).toBe('fractions');
    expect(topicIconName('ch10')).toBe('bodmas');
  });

  it('falls back to a safe icon for anything unknown', () => {
    for (const id of ['', 'nonsense', 'gr5_no_such_chapter', 'ch99', 'grade1', 'GR5_']) {
      expect(topicIconName(id)).toBe(DEFAULT_TOPIC_ICON);
    }
    expect(names.has(DEFAULT_TOPIC_ICON)).toBe(true);
  });

  it('ignores case and stray spaces', () => {
    expect(topicIconName(' GR5_Fractions ')).toBe('fractions');
    expect(topicIconName('CH21')).toBe('circle');
  });
});
