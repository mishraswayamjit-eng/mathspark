import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LookProvider } from '@/lib/look/LookProvider';
import type { Look } from '@/lib/look/looks';
import LevelPicker, { LEVEL_CHOICES, levelChoiceLabel } from '@/components/topics/LevelPicker';
import TopicRouteView from '@/components/topics/TopicRouteView';
import TopicRouteNotebook, { type TopicRouteProps } from '@/components/topics/TopicRouteNotebook';
import TopicRouteWorld from '@/components/topics/TopicRouteWorld';
import { TOPIC_TREE } from '@/data/topicTree';
import { practiceUrlForNode } from '@/lib/brain/practiceUrl';
import { practiceHrefWithLevel } from '@/lib/practice/level';
import type { ChapterChoice } from '@/lib/chapters/offer';

// "Pick a level" on the topic page: four radio choices (Mixed first and chosen by
// default), drawn in both looks, and every practice link on the page carries the chosen
// level, the chapter rows included (a chapter and a level combine).

Object.assign(globalThis, { React });

function inLook(look: Look, el: ReactElement): string {
  return renderToStaticMarkup(createElement(LookProvider, { initialLook: look, chooserOn: true, children: el }));
}

function hrefs(html: string): string[] {
  return Array.from(html.matchAll(/href="([^"]*)"/g)).map((m) => m[1].replace(/&amp;/g, '&'));
}

function node(id: string) {
  const n = TOPIC_TREE.find((t) => t.id === id);
  if (!n) throw new Error(id);
  return n;
}

const CHAPTERS: ChapterChoice[] = [
  { id: 'gr5_fractions.of', name: 'Fraction of a number', blurb: 'b', order: 1, count: 20 },
  { id: 'gr5_fractions.compare', name: 'Compare fractions', blurb: 'b', order: 2, count: 15 },
];

function props(id: string, practiceHref: string, chapters: ChapterChoice[] | null = null): TopicRouteProps {
  const n = node(id);
  return {
    node: { id: n.id, dbTopicId: n.dbTopicId, subTopicKey: n.subTopicKey },
    grade: n.grade,
    extra: false,
    watch: [],
    doLinks: [],
    practiceHref,
    practiceLine: 'line',
    progress: null,
    settled: true,
    topicName: n.name,
    chapters,
  };
}

describe('LevelPicker', () => {
  it('offers Mixed, Easy, Medium, Hard as a radio group, each at least 48px', () => {
    const html = renderToStaticMarkup(createElement(LevelPicker, { value: null, onChange: () => undefined }));
    expect(LEVEL_CHOICES.map(levelChoiceLabel)).toEqual(['Mixed', 'Easy', 'Medium', 'Hard']);
    expect(html).toContain('role="radiogroup"');
    expect(html.match(/role="radio"/g)?.length).toBe(4);
    expect(html.match(/min-h-\[48px\]/g)?.length).toBe(4);
    // Mixed is chosen by default and is the one reachable by Tab.
    expect(html).toMatch(/aria-checked="true" tabindex="0"[^>]*data-level="mixed"/);
    expect(html.match(/aria-checked="true"/g)?.length).toBe(1);
  });

  it('marks the chosen level', () => {
    const html = renderToStaticMarkup(createElement(LevelPicker, { value: 'hard', onChange: () => undefined }));
    expect(html).toMatch(/aria-checked="true" tabindex="0"[^>]*data-level="hard"/);
    expect(html).toContain('Only Hard questions');
  });

  it('uses tokens, no hex colours and no banned type sizes', () => {
    const html = renderToStaticMarkup(createElement(LevelPicker, { value: 'easy', onChange: () => undefined }));
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
    expect(html).not.toMatch(/text-xs|text-sm|uppercase|text-\[\d+px\]/);
  });
});

describe('the topic page with "Pick a level"', () => {
  it('draws the picker in both looks, Mixed by default, with the practice links unchanged', () => {
    for (const look of ['notebook', 'world'] as Look[]) {
      const p = props('gr5_fractions', practiceUrlForNode(node('gr5_fractions')), CHAPTERS);
      const html = inLook(look, createElement(TopicRouteView, p));
      expect(html, look).toContain('data-testid="topic-level"');
      expect(html.match(/data-testid="topic-level-choice"/g)?.length, look).toBe(4);
      for (const h of hrefs(html).filter((x) => x.startsWith('/practice/'))) expect(h, look).not.toContain('level=');
    }
  });

  it('every practice link carries the chosen level, chapter rows included', () => {
    const base = practiceUrlForNode(node('gr5_fractions'));
    const withHard = practiceHrefWithLevel(base, 'hard');
    for (const view of [TopicRouteNotebook, TopicRouteWorld]) {
      const html = inLook('notebook', createElement(view, props('gr5_fractions', withHard, CHAPTERS)));
      const practice = hrefs(html).filter((x) => x.startsWith('/practice/'));
      expect(practice.length).toBeGreaterThanOrEqual(1 + CHAPTERS.length);
      for (const h of practice) expect(new URLSearchParams(h.split('?')[1]).get('level')).toBe('hard');
      const chapterLinks = practice.filter((h) => h.includes('chapter='));
      expect(chapterLinks.map((h) => new URLSearchParams(h.split('?')[1]).get('chapter')).sort()).toEqual(
        CHAPTERS.map((c) => c.id).sort(),
      );
    }
  });

  it('is offered in every grade, a Grade 4 chapter topic included', () => {
    const html = inLook('notebook', createElement(TopicRouteView, props('gr4_decimals', practiceUrlForNode(node('gr4_decimals')))));
    expect(html).toContain('data-testid="topic-level"');
  });
});
