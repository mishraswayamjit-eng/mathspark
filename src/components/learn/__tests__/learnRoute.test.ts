import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LookProvider } from '@/lib/look/LookProvider';
import type { Look } from '@/lib/look/looks';
import LearnHubView from '@/components/learn/LearnHubView';
import { learnMap } from '@/components/learn/learnMap';
import { usesSeaMap } from '@/components/learn/LearnHubWorld';
import { MAP_ORDER } from '@/components/places/SeaMap';
import TopicRouteView, { type TopicRouteViewProps } from '@/components/topics/TopicRouteView';
import { getListedTopics, groupByFamily, isExtraTopic } from '@/components/topics/TopicList';
import { pickNextTopic, toProgressData, type TopicProgressData } from '@/components/topics/topicStanding';
import { TOPIC_TREE, type TopicNode } from '@/data/topicTree';
import { topicFamily } from '@/data/topicColors';
import { practiceUrlForNode } from '@/lib/brain/practiceUrl';
import type { ChapterChoice } from '@/lib/chapters/offer';
import { buildTopicGroups, practiceSummary } from '@/app/(app)/topic/[nodeId]/topicContent';

// The Learn hub and the topic page's route are the two look layouts this build owns
// (design/PLAYFUL-WORLD-BUILD-PLAN.md section 2). Whatever the look, a child must find
// the same topics, links, words, order and test ids: the end-to-end tests run in one
// look and must hold in the other. These tests draw both views from the same data and
// compare them.

// Vitest compiles JSX with the classic runtime (see ui/__tests__/icon.test.ts).
Object.assign(globalThis, { React });

/** Draws `el` in a look, without the provider's (empty) screen-reader status line. */
function inLook(look: Look, el: ReactElement): string {
  return renderToStaticMarkup(createElement(LookProvider, { initialLook: look, chooserOn: true, children: el })).replace(
    /<div role="status" aria-live="polite" class="sr-only"><\/div>$/,
    '',
  );
}

/** Every href on the page, in order. */
function hrefs(html: string): string[] {
  return Array.from(html.matchAll(/href="([^"]*)"/g)).map((m) => m[1].replace(/&amp;/g, '&'));
}

/** Every data-testid, in order (with data-chapter where present). */
function testIds(html: string): string[] {
  return Array.from(html.matchAll(/data-testid="([^"]*)"(?:\s+data-chapter="([^"]*)")?/g)).map((m) =>
    m[2] ? `${m[1]}:${m[2]}` : m[1],
  );
}

/** The words a child reads (tags stripped, entities decoded, sr-only text kept). */
function words(html: string): Set<string> {
  const text = html
    .replace(/<svg[\s\S]*?<\/svg>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;|\u00a0/g, ' ');
  return new Set(text.split(/\s+/).filter(Boolean));
}

const G5_PROGRESS: TopicProgressData = toProgressData({
  nodeTopics: [
    { id: 'gr5_placevalue', attempted: 30, mastery: 0.95 },
    { id: 'gr5_operations1', attempted: 22, mastery: 0.8 },
    { id: 'gr5_divisibility', attempted: 9, mastery: 0.35 },
    { id: 'gr5_fractions', attempted: 12, mastery: 0.58 },
    { id: 'gr5_equations', attempted: 20, mastery: 0.78 },
  ],
});

describe('Learn hub: the same topics in both looks', () => {
  for (const grade of [2, 4, 5, 9]) {
    it(`Grade ${grade}: the same topic links, in the same order, and the same test ids`, () => {
      const progress = grade === 5 ? G5_PROGRESS : null;
      const nb = inLook('notebook', createElement(LearnHubView, { grade, progress }));
      const wd = inLook('world', createElement(LearnHubView, { grade, progress }));
      const topicLinks = (h: string) => hrefs(h).filter((x) => x.startsWith('/topic/'));
      expect(topicLinks(nb).length).toBe(getListedTopics(grade).length);
      expect(topicLinks(wd)).toEqual(topicLinks(nb));
      for (const x of topicLinks(wd)) expect(x).toMatch(/\?from=learn$/);
      // The map adds only links to the families further down the page.
      const extra = hrefs(wd).filter((x) => !hrefs(nb).includes(x));
      for (const x of extra) expect(x).toMatch(/^#fam-(number|algebra|parts|comparing|shape)$/);
      expect(testIds(wd).filter((t) => t !== 'learn-map')).toEqual(testIds(nb));
    });
  }

  it('every word of the Notebook hub is in the Adventure hub (the same wording)', () => {
    const nb = words(inLook('notebook', createElement(LearnHubView, { grade: 5, progress: G5_PROGRESS })));
    const wd = words(inLook('world', createElement(LearnHubView, { grade: 5, progress: G5_PROGRESS })));
    for (const w of Array.from(nb)) expect(wd.has(w), w).toBe(true);
    // No place name is written as text (owner decision 10.2: pictures only).
    for (const place of ['Orchard', 'Bay', 'Dunes', 'Market', 'Peaks', 'Summit']) expect(wd.has(place), place).toBe(false);
  });

  it('draws Notebook when the look is Notebook or the chooser is off', () => {
    const off = renderToStaticMarkup(createElement(LearnHubView, { grade: 5, progress: G5_PROGRESS }));
    expect(off).not.toContain('data-testid="learn-map"');
    expect(inLook('notebook', createElement(LearnHubView, { grade: 5, progress: G5_PROGRESS }))).toBe(off);
    expect(inLook('world', createElement(LearnHubView, { grade: 5, progress: G5_PROGRESS }))).toContain(
      'data-testid="learn-map"',
    );
  });

  it('the map has one island per family, in list order, each linking to its band', () => {
    const wd = inLook('world', createElement(LearnHubView, { grade: 5, progress: G5_PROGRESS }));
    const map = learnMap(5, G5_PROGRESS);
    const exam = getListedTopics(5).filter((n) => !isExtraTopic(n));
    expect(map.places.map((p) => p.family)).toEqual(groupByFamily(exam).map((g) => g.family));
    for (const p of map.places) {
      expect(wd).toContain(`href="#fam-${p.family}"`);
      expect(wd).toContain(`id="fam-${p.family}"`);
    }
    const next = pickNextTopic(exam, G5_PROGRESS);
    expect(next).not.toBeNull();
    expect(map.current).toBe(topicFamily(next!.node.id));
    // Only the current family's island says "here".
    expect((wd.match(/aria-describedby="learn-here-note"/g) || []).length).toBe(1);
    expect(wd).toContain('Your next topic is here');
  });

  it('uses the shared sea map only when the grade has all five places; otherwise only its own', () => {
    for (const grade of [2, 3, 4, 5, 6, 7, 8, 9]) {
      const map = learnMap(grade, null);
      const wd = inLook('world', createElement(LearnHubView, { grade, progress: null }));
      const shared = wd.includes('data-sea-map');
      expect(shared, `Grade ${grade}`).toBe(usesSeaMap(map));
      expect(shared, `Grade ${grade}`).toBe(map.places.length === 5);
      // Every family on the list has exactly one island link; no other family has one.
      const links = hrefs(wd).filter((x) => x.startsWith('#fam-'));
      expect(links, `Grade ${grade}`).toEqual(
        (shared ? MAP_ORDER : map.places.map((p) => p.family)).map((f) => `#fam-${f}`),
      );
      if (!shared) expect(wd).not.toContain('data-island=');
    }
  });

  it('no progress: no island is "here", and the per-place progress is unknown', () => {
    const map = learnMap(5, null);
    expect(map.current).toBeNull();
    for (const p of map.places) expect(p.pct).toBeNull();
    const wd = inLook('world', createElement(LearnHubView, { grade: 5, progress: null }));
    expect(wd).not.toContain('learn-here-note');
  });

  it('while the grade is not known both looks hold the space with placeholders', () => {
    const wd = inLook('world', createElement(LearnHubView, { grade: null, progress: null }));
    expect(hrefs(wd).filter((x) => x.startsWith('/topic/') || x.startsWith('#fam-'))).toEqual([]);
    expect(wd).toContain('Learn');
  });
});

// ── Topic page ────────────────────────────────────────────────────────────────

function node(id: string): TopicNode {
  const n = TOPIC_TREE.find((t) => t.id === id);
  if (!n) throw new Error(id);
  return n;
}

const FRACTION_CHAPTERS: ChapterChoice[] = [
  { id: 'gr5_fractions.understand', name: 'Understanding fractions', blurb: 'Equivalent fractions.', order: 1, count: 45 },
  { id: 'gr5_fractions.compare', name: 'Comparing fractions', blurb: 'Which is greater?', order: 2, count: 63 },
  { id: 'gr5_fractions.add', name: 'Adding fractions', blurb: 'Add and take away.', order: 3, count: 1 },
];

function topicProps(
  id: string,
  attempted: number,
  mastery: number,
  chapters: ChapterChoice[] | null,
  living: TopicRouteViewProps['living'] = null,
): TopicRouteViewProps {
  const n = node(id);
  const groups = buildTopicGroups(n);
  const progress = n.subTopicKey
    ? toProgressData({ nodeTopics: [{ id: n.id, attempted, mastery }] })
    : toProgressData({ topics: [{ id: n.dbTopicId, mastery: '', attempted, correct: Math.round(attempted * mastery) }] });
  return {
    node: { id: n.id, dbTopicId: n.dbTopicId, subTopicKey: n.subTopicKey },
    grade: n.grade,
    extra: isExtraTopic(n),
    watch: groups.watch,
    doLinks: groups.do,
    practiceHref: practiceUrlForNode(n),
    practiceLine: practiceSummary(n),
    progress,
    settled: true,
    topicName: n.name,
    chapters,
    living,
  };
}

const CASES: Array<[string, string, number, number, ChapterChoice[] | null]> = [
  ['Grade 5 with chapters, under way', 'gr5_fractions', 12, 0.6, FRACTION_CHAPTERS],
  ['Grade 5 with chapters, new', 'gr5_fractions', 0, 0, FRACTION_CHAPTERS],
  ['Grade 5 without chapters, mastered', 'gr5_angles', 15, 0.95, null],
  ['Grade 4 (no chapters in this release)', 'gr4_fractions', 6, 0.5, null],
];

describe('Topic route: the same stops in both looks', () => {
  for (const [label, id, a, m, chapters] of CASES) {
    it(`${label}: the same links, test ids and words`, () => {
      const props = topicProps(id, a, m, chapters);
      const nb = inLook('notebook', createElement(TopicRouteView, props));
      const wd = inLook('world', createElement(TopicRouteView, props));
      // The overview's links go to the stops on the same page; every other link is the same.
      expect(hrefs(wd).filter((x) => !x.startsWith('#stop-'))).toEqual(hrefs(nb));
      expect(testIds(wd).filter((t) => t !== 'topic-route-overview')).toEqual(testIds(nb));
      const nw = words(nb);
      const ww = words(wd);
      for (const w of Array.from(nw)) expect(ww.has(w), w).toBe(true);
      // The overview: one link per stop, the next one marked as the current step.
      const stopLinks = hrefs(wd).filter((x) => x.startsWith('#stop-'));
      expect(stopLinks.length).toBeGreaterThanOrEqual(1);
      expect(stopLinks.length).toBeLessThanOrEqual(3);
      for (const x of stopLinks) expect(wd).toContain(`id="${x.slice(1)}"`);
      const nextCount = (nb.match(/>Next</g) || []).length;
      expect((wd.match(/aria-current="step"/g) || []).length).toBe(nextCount > 0 ? 1 : 0);
    });
  }

  it('Pick a chapter: "All of <topic>" first, then the chapters in order with counts', () => {
    const wd = inLook('world', createElement(TopicRouteView, topicProps('gr5_fractions', 12, 0.6, FRACTION_CHAPTERS)));
    expect((wd.match(/data-testid="topic-chapters"/g) || []).length).toBe(1);
    const ids = testIds(wd);
    const at = ids.indexOf('topic-chapter-all');
    expect(at).toBeGreaterThan(ids.indexOf('topic-practise'));
    expect(ids.slice(at + 1, at + 4)).toEqual(FRACTION_CHAPTERS.map((c) => `topic-chapter:${c.id}`));
    expect(wd).toContain('All of Fractions');
    expect(wd).toContain('45 questions');
    expect(wd).toContain('1 question<');
    expect(wd).toContain('<h2 id="pick-a-chapter-heading"');
  });

  it('no chapters: no chapter section and no chapter links', () => {
    for (const id of ['gr5_angles', 'gr4_fractions']) {
      const wd = inLook('world', createElement(TopicRouteView, topicProps(id, 3, 0.5, null)));
      expect(wd).not.toContain('topic-chapters');
      expect(wd).not.toContain('chapter=');
    }
  });

  it('the Do group starts with Practise in both looks', () => {
    for (const look of ['notebook', 'world'] as Look[]) {
      const html = inLook(look, createElement(TopicRouteView, topicProps('gr5_fractions', 12, 0.6, FRACTION_CHAPTERS)));
      const doAt = html.indexOf('data-testid="topic-group-do"');
      const firstLi = html.indexOf('<li', doAt);
      expect(html.slice(firstLi, firstLi + 60)).toContain('data-testid="topic-practise"');
    }
  });

  it('draws Notebook when the chooser is off', () => {
    const props = topicProps('gr5_fractions', 12, 0.6, FRACTION_CHAPTERS);
    const off = renderToStaticMarkup(createElement(TopicRouteView, props));
    expect(off).not.toContain('topic-route-overview');
    expect(inLook('notebook', createElement(TopicRouteView, props))).toBe(off);
  });
});

// ── Living Maths counts (Release 2) ───────────────────────────────────────────

describe('Living Maths counts: the same lines in both looks', () => {
  it('Learn: the Living Maths card and its count line, the same words and test ids', () => {
    const props = { grade: 5, progress: G5_PROGRESS, livingServed: 1234 };
    const nb = inLook('notebook', createElement(LearnHubView, props));
    const wd = inLook('world', createElement(LearnHubView, props));
    for (const html of [nb, wd]) {
      expect(html).toContain('data-testid="learn-living-count"');
      expect(html).toContain('1,234 questions with an animated explanation');
      expect(html).toContain('href="/learn/living"');
    }
    expect(testIds(wd).filter((t) => t !== 'learn-map')).toEqual(testIds(nb));
    const nw = words(nb);
    const ww = words(wd);
    for (const w of Array.from(nw)) expect(ww.has(w), w).toBe(true);
  });

  it('Learn: no card when Living Maths is off or there are none, in both looks', () => {
    for (const livingServed of [null, 0, undefined]) {
      for (const look of ['notebook', 'world'] as Look[]) {
        const html = inLook(look, createElement(LearnHubView, { grade: 5, progress: G5_PROGRESS, livingServed }));
        expect(html).not.toContain('data-testid="learn-living"');
        expect(html).not.toContain('learn-living-count');
      }
    }
  });

  const LIVING = { served: 109, chapters: { 'gr5_fractions.understand': 45, 'gr5_fractions.compare': 18 } };

  it('Topic: the Watch and learn line and the chapter markers, the same words and test ids', () => {
    const props = topicProps('gr5_fractions', 12, 0.6, FRACTION_CHAPTERS, LIVING);
    const nb = inLook('notebook', createElement(TopicRouteView, props));
    const wd = inLook('world', createElement(TopicRouteView, props));
    for (const html of [nb, wd]) {
      expect((html.match(/data-testid="topic-living-count"/g) || []).length).toBe(1);
      expect(html).toContain('109 questions in this topic have');
      // 45 of 45: "All with"; 18 of 63: "18 with"; none for the third chapter.
      expect((html.match(/data-testid="topic-chapter-living"/g) || []).length).toBe(2);
      expect(html).toContain('All with an animated explanation');
      expect(html).toContain('18 with an animated explanation');
      // The line sits in the Watch and learn stop, before the Do stops.
      expect(html.indexOf('topic-living-count')).toBeGreaterThan(html.indexOf('data-testid="topic-group-watch"'));
      expect(html.indexOf('topic-living-count')).toBeLessThan(html.indexOf('data-testid="topic-group-do"'));
    }
    expect(testIds(wd).filter((t) => t !== 'topic-route-overview')).toEqual(testIds(nb));
    const nw = words(nb);
    const ww = words(wd);
    for (const w of Array.from(nw)) expect(ww.has(w), w).toBe(true);
  });

  it('Topic: nothing about animated explanations when Living Maths is off, in both looks', () => {
    for (const look of ['notebook', 'world'] as Look[]) {
      const html = inLook(look, createElement(TopicRouteView, topicProps('gr5_fractions', 12, 0.6, FRACTION_CHAPTERS, null)));
      expect(html).not.toContain('topic-living-count');
      expect(html).not.toContain('topic-chapter-living');
    }
  });
});
