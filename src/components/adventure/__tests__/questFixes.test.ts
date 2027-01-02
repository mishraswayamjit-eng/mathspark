import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { LevelCounts, PracticeLevel } from '@/lib/practice/level';
import type { QuestInfo, SessionEndProps, SessionTopSlotProps } from '@/components/practice/dressSlots';

// Fixes from the signed-in walks of the quest screens (390px and 1440px):
//   1. the quest top's level select offers an empty level disabled, with the kind word,
//      exactly as the Notebook top bar does (story word and plain term kept);
//   2. a line said while a question was open (the welcome on question 1) does not stay
//      up beside the answer;
//   3. on a phone the ladder strip takes its own row, so the step name is not cut to "W…";
//   4. camp's three tiles keep the floating Ask Sparky button's lane clear.

// The components use the classic JSX transform in tests.
Object.assign(globalThis, { React });

vi.mock('next/navigation', () => ({
  usePathname: () => '/practice/gr5_triangles',
  useRouter: () => ({ push() {}, replace() {}, prefetch() {} }),
  useSearchParams: () => new URLSearchParams(),
}));

import QuestTop from '../QuestTop';
import QuestCompanion from '../QuestCompanion';
import Camp from '../Camp';
import { QUEST_LINES, companionCaption } from '@/lib/adventure/lines';

const noop = () => {};
const html = (el: React.ReactElement) => renderToStaticMarkup(el);

const QUEST: QuestInfo = {
  results: [],
  index: 0,
  total: 10,
  answered: false,
  settled: false,
  firstRight: false,
  firstPick: null,
  reviewing: false,
  challenge: false,
  level: null,
  topic: 'gr5_triangles',
  childInitial: 'A',
  xp: 0,
  onLadder: false,
};

function top(level: PracticeLevel | null, levelCounts?: LevelCounts | null, quest: Partial<QuestInfo> = {}) {
  const bar: SessionTopSlotProps['bar'] = {
    onBack: noop,
    topic: 'gr5_triangles',
    title: 'Triangles',
    level,
    onPickLevel: noop,
    levelCounts,
    progress: createElement('span', null, 'ladder'),
  };
  return html(createElement(QuestTop, { bar, xp: 0, voice: null, quest: { ...QUEST, level, ...quest } }));
}

describe('1. the quest top level select: an empty level is offered disabled', () => {
  it('"Gentle path · Easy (none yet)", disabled, when Easy has no question here', () => {
    const out = top(null, { easy: 0, medium: 9, hard: 4 });
    expect(out).toContain('data-testid="practice-level-pick"');
    expect(out).toMatch(/<option value="easy" disabled="">Gentle path · Easy \(none yet\)<\/option>/);
    expect(out).toMatch(/<option value="medium">Steady path · Medium<\/option>/);
    expect(out).toMatch(/<option value="hard">Steep path · Hard<\/option>/);
    expect(out).toMatch(/<option value="mixed" selected="">Surprise me · Mixed<\/option>/);
  });

  it('every level is offered when the counts are unknown (a failed read), as in Notebook', () => {
    for (const counts of [null, undefined]) {
      const out = top(null, counts);
      expect(out).not.toContain('disabled=""');
      expect(out).not.toContain('none yet');
    }
  });

  it('the level the session is on stays selectable, even if it counts as empty', () => {
    const out = top('easy', { easy: 0, medium: 9, hard: 0 });
    expect(out).toMatch(/<option value="easy" selected="">Gentle path · Easy<\/option>/);
    expect(out).toMatch(/<option value="hard" disabled="">Steep path · Hard \(none yet\)<\/option>/);
  });
});

describe('2. a line said while the question was open does not stay beside the answer', () => {
  const welcome = 'Welcome back. The first question is up.';

  it('companionCaption: the open line gives way once the question is answered', () => {
    expect(companionCaption(welcome, false, welcome)).toBe(welcome);
    expect(companionCaption(welcome, true, welcome)).toBe('');
  });

  it('companionCaption: a line that came with the answer (or after it) is shown', () => {
    expect(companionCaption('Yes, that is it.', true, welcome)).toBe('Yes, that is it.');
    expect(companionCaption('', true, welcome)).toBe('');
    // Not known what was up while the question was open: nothing is hidden.
    expect(companionCaption(welcome, true, null)).toBe(welcome);
  });

  it('the companion shows the welcome on the open first question', () => {
    const out = html(createElement(QuestCompanion, { mood: 'thinking', caption: welcome, onAskSparky: noop, quest: QUEST }));
    expect(out).toContain(welcome);
    expect(out).not.toContain(QUEST_LINES.thinking);
  });

  it('drawn first with the question already answered, the companion hides nothing', () => {
    const out = html(createElement(QuestCompanion, { mood: 'thinking', caption: 'Yes, that is it.', onAskSparky: noop, quest: { ...QUEST, answered: true } }));
    expect(out).toContain('Yes, that is it.');
  });
});

describe('3. on a phone the ladder strip has a row of its own', () => {
  it('the strip is full width on a phone and shares the row from tab', () => {
    const out = top(null, null, { onLadder: true });
    const strip = out.match(/<div class="([^"]*)" data-quest-strip="">/);
    expect(strip).not.toBeNull();
    const cls = (strip as RegExpMatchArray)[1].split(' ');
    expect(cls).toEqual(expect.arrayContaining(['min-w-0', 'w-full', 'tab:w-auto', 'tab:flex-1']));
    // No bare flex-1 (basis 0) on a phone: that is what squeezed the step name beside the select.
    expect(cls).not.toContain('flex-1');
    expect(out).toContain('ladder');
  });

  it('no strip when the session has no ladder or review', () => {
    expect(top(null, null)).not.toContain('data-quest-strip');
  });
});

describe("4. camp's tiles keep the floating Ask Sparky button's lane clear", () => {
  it('the tile row keeps --shell-fab-lane (less its 36px from the edge) at its right', () => {
    const props: SessionEndProps = {
      results: [
        { questionId: 'a', questionText: 'a', wasCorrect: true, selectedAnswer: 'A', correctAnswer: 'A' },
        { questionId: 'b', questionText: 'b', wasCorrect: true, selectedAnswer: 'A', correctAnswer: 'A' },
        { questionId: 'c', questionText: 'c', wasCorrect: false, selectedAnswer: 'B', correctAnswer: 'A' },
      ],
      totalXp: 40,
      topicName: 'Triangles',
      onPractiseAgain: noop,
      topicId: 'gr5_triangles',
    };
    const out = html(createElement(Camp, props));
    const tiles = out.match(/<div class="([^"]*)" role="group" aria-label="How this quest went" data-quest-tiles="">/);
    expect(tiles).not.toBeNull();
    expect((tiles as RegExpMatchArray)[1]).toContain('mr-[max(0px,calc(var(--shell-fab-lane,0px)_-_36px))]');
    // The page's 16px and the card's 20px on a phone: the 36px above.
    expect(out).toContain('px-4 pt-6');
    expect(out).toContain('ui-card ui-card-pop p-5');
  });
});
