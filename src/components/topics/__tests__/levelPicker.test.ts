import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LookProvider } from '@/lib/look/LookProvider';
import type { Look } from '@/lib/look/looks';
import LevelPicker, { LEVEL_CHOICES, emptyLevelsLine, levelChoiceLabel } from '@/components/topics/LevelPicker';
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

describe('level availability ("a level with no question is not offered as if it had some")', () => {
  const NO_EASY = { easy: 0, medium: 12, hard: 5 };

  it('draws an empty level disabled, with one kind line, and never checked', () => {
    const html = renderToStaticMarkup(createElement(LevelPicker, { value: null, onChange: () => undefined, counts: NO_EASY }));
    expect(html).toMatch(/aria-disabled="true" disabled=""[^>]*data-level="easy"/);
    expect(html.match(/disabled=""/g)?.length).toBe(1);
    expect(html).toContain('data-testid="topic-level-empty"');
    expect(html).toContain('No Easy questions in this topic yet. Try another level.');
    expect(html).not.toMatch(/wrong|incorrect|failed|error/i);
  });

  it('offers every level when the counts are unknown or none is empty', () => {
    for (const counts of [null, undefined, { easy: 1, medium: 1, hard: 1 }]) {
      const html = renderToStaticMarkup(createElement(LevelPicker, { value: null, onChange: () => undefined, counts }));
      expect(html).not.toContain('disabled=""');
      expect(html).not.toContain('topic-level-empty');
    }
  });

  it('names two or three empty levels in one line', () => {
    expect(emptyLevelsLine({ easy: 0, medium: 0, hard: 4 })).toBe('No Easy or Medium questions in this topic yet. Try another level.');
    expect(emptyLevelsLine({ easy: 0, medium: 0, hard: 0 })).toBe('No Easy, Medium or Hard questions in this topic yet. Try another level.');
    expect(emptyLevelsLine({ easy: 2, medium: 3, hard: 4 })).toBeNull();
  });

  it('a chapter with none of the picked level opens Mixed in that chapter, and says so (both views)', () => {
    const withEasy = practiceHrefWithLevel(practiceUrlForNode(node('gr5_fractions')), 'easy');
    const gap = { name: 'Easy', chapters: [CHAPTERS[0].id] };
    for (const view of [TopicRouteNotebook, TopicRouteWorld]) {
      const html = inLook('notebook', createElement(view, { ...props('gr5_fractions', withEasy, CHAPTERS), levelGap: gap }));
      const chapterLinks = hrefs(html).filter((h) => h.includes('chapter='));
      for (const h of chapterLinks) {
        const q = new URLSearchParams(h.split('?')[1]);
        expect(q.get('level'), h).toBe(q.get('chapter') === CHAPTERS[0].id ? null : 'easy');
      }
      expect(html).toContain('No Easy questions here yet, so this one is Mixed');
    }
  });

  it('the topic page never links to an empty level, even when it was remembered', () => {
    const p = { ...props('gr5_fractions', practiceUrlForNode(node('gr5_fractions')), CHAPTERS), levels: { all: NO_EASY, chapters: {} } };
    const html = inLook('notebook', createElement(TopicRouteView, p));
    expect(html).toMatch(/disabled=""[^>]*data-level="easy"/);
    for (const h of hrefs(html).filter((x) => x.startsWith('/practice/'))) expect(h).not.toContain('level=easy');
  });
});
