import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// "Timed set" on the topic page (src/lib/timedSet.ts): drawn in both looks, after the
// level picker and before the chapter list, only when the server offers one; the words
// never name past papers, and the part uses tokens only.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/topic/gr5_fractions',
}));

import { LookProvider } from '@/lib/look/LookProvider';
import type { Look } from '@/lib/look/looks';
import TopicRouteView from '@/components/topics/TopicRouteView';
import TimedSetEntry from '@/components/topics/TimedSetEntry';
import { PastPapersSetting } from '@/components/pastPapers/PastPapersSetting';
import type { TopicRouteProps } from '@/components/topics/TopicRouteNotebook';
import { TOPIC_TREE } from '@/data/topicTree';
import { practiceUrlForNode } from '@/lib/brain/practiceUrl';
import type { ChapterChoice } from '@/lib/chapters/offer';
import type { TimedSetOffer } from '@/lib/timedSet';

Object.assign(globalThis, { React });

function inLook(look: Look, el: ReactElement): string {
  return renderToStaticMarkup(createElement(LookProvider, { initialLook: look, chooserOn: true, children: el }));
}

const NODE = TOPIC_TREE.find((t) => t.id === 'gr5_fractions')!;
const OFFER: TimedSetOffer = { nodeId: 'gr5_fractions', questions: 10, minutes: 15 };
const CHAPTERS: ChapterChoice[] = [
  { id: 'gr5_fractions.of', name: 'Fraction of a number', blurb: 'b', order: 1, count: 20 },
  { id: 'gr5_fractions.compare', name: 'Compare fractions', blurb: 'b', order: 2, count: 15 },
];

function props(offer: TimedSetOffer | null): TopicRouteProps {
  return {
    node: { id: NODE.id, dbTopicId: NODE.dbTopicId, subTopicKey: NODE.subTopicKey },
    grade: NODE.grade,
    extra: false,
    watch: [],
    doLinks: [],
    practiceHref: practiceUrlForNode(NODE),
    practiceLine: 'line',
    progress: null,
    settled: true,
    topicName: NODE.name,
    chapters: CHAPTERS,
    timedSetOffer: offer,
  };
}

describe('the topic page with a timed set', () => {
  it('draws the entry in both looks, after the level picker and before the chapters', () => {
    for (const look of ['notebook', 'world'] as Look[]) {
      const html = inLook(look, createElement(TopicRouteView, props(OFFER)));
      expect(html, look).toContain('data-testid="topic-timed-set"');
      expect(html, look).toContain('Start timed set');
      const level = html.indexOf('data-testid="topic-level"');
      const timed = html.indexOf('data-testid="topic-timed-set"');
      const chapters = html.indexOf('data-testid="topic-chapters"');
      expect(level, look).toBeGreaterThan(-1);
      expect(timed, look).toBeGreaterThan(level);
      expect(chapters, look).toBeGreaterThan(timed);
    }
  });

  it('is absent when the server offers none (under ten questions, another grade, an extra topic)', () => {
    for (const look of ['notebook', 'world'] as Look[]) {
      const html = inLook(look, createElement(TopicRouteView, props(null)));
      expect(html, look).not.toContain('data-testid="topic-timed-set"');
      expect(html, look).toContain('data-testid="topic-level"');
    }
  });

  it('says what the set is, in exam-style words that never name past papers', () => {
    for (const on of [true, false]) {
      const html = renderToStaticMarkup(
        createElement(PastPapersSetting, { enabled: on, children: createElement(TimedSetEntry, { offer: OFFER }) }),
      );
      expect(html).toContain('10 exam-style questions, Medium and Hard, in 15 minutes.');
      expect(html.toLowerCase()).not.toContain('past paper');
      expect(html).not.toMatch(/wrong|incorrect|failed|error/i);
    }
  });

  it('uses tokens, no hex colours and no banned type sizes', () => {
    const html = renderToStaticMarkup(createElement(TimedSetEntry, { offer: OFFER }));
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
    expect(html).not.toMatch(/text-xs|text-sm|uppercase|text-\[\d+px\]/);
    expect(html).toContain('aria-labelledby="timed-set-heading"');
  });
});
