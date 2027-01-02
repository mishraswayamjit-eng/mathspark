/**
 * Living Maths entry points per grade (design/living-maths/G4-PLAN.md, Phase 0): the
 * availability map, the Living Maths home's lists, the Learn card, the topic page's line,
 * chapter markers and "Watch it move" rows, all read LIVING_GRADES.
 *
 *   - default switches (LIVING_GRADES unset): Grade 4 has no entry point at all;
 *   - LIVING_GRADES=5,4: Grade 4's map, list, card and topic lines appear, with the counts
 *     the Grade 4 census measured; Grade 5's stay exactly as they are.
 */

import { afterEach, describe, expect, it } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TOPIC_TREE, getTopicsForGrade } from '@/data/topicTree';
import { practiceUrlForNode } from '@/lib/brain/practiceUrl';
import LearnHubView from '@/components/learn/LearnHubView';
import { buildTopicGroups } from '@/app/(app)/topic/[nodeId]/topicContent';
import LivingHome, { hubForGrade } from '@/app/(app)/learn/living/LivingHome';
import { livingServedFor, type LivingByGrade } from '@/lib/living/grades';
import { livingServesNode } from '@/lib/living/registry';
import { livingHubData, type LivingHubData } from '@/lib/livingHub';
import {
  clearLivingAvailabilityMemo,
  livingAvailability,
  livingAvailabilityByGrade,
  livingForTopic,
} from '@/lib/livingAvailability';

// Vitest compiles JSX with the classic runtime (see ui/__tests__/icon.test.ts).
Object.assign(globalThis, { React });

const saved = { maths: process.env.LIVING_MATHS, grades: process.env.LIVING_GRADES };

function set(grades: string | undefined, maths?: string): void {
  if (grades === undefined) delete process.env.LIVING_GRADES;
  else process.env.LIVING_GRADES = grades;
  if (maths === undefined) delete process.env.LIVING_MATHS;
  else process.env.LIVING_MATHS = maths;
  clearLivingAvailabilityMemo();
}

afterEach(() => {
  if (saved.grades === undefined) delete process.env.LIVING_GRADES;
  else process.env.LIVING_GRADES = saved.grades;
  if (saved.maths === undefined) delete process.env.LIVING_MATHS;
  else process.env.LIVING_MATHS = saved.maths;
  clearLivingAvailabilityMemo();
});

/** What the Learn page (src/app/(app)/learn/page.tsx) hands the browser. */
function learnPageLiving(): LivingByGrade | null {
  const maps = livingAvailabilityByGrade();
  if (maps.length === 0) return null;
  const out: LivingByGrade = { grades: [], served: {} };
  for (const m of maps) {
    out.grades.push(m.grade);
    out.served[m.grade] = m.served;
  }
  return out;
}

/** What the Living Maths home page hands the browser. */
function hubs(): LivingHubData[] {
  const out: LivingHubData[] = [];
  for (const m of livingAvailabilityByGrade()) {
    const h = livingHubData(m);
    if (h) out.push(h);
  }
  return out;
}

/** The Learn hub for a child of this grade, as LearnIndex draws it. */
function learnHtml(grade: number): string {
  const living = learnPageLiving();
  return renderToStaticMarkup(
    createElement(LearnHubView, {
      grade,
      progress: null,
      livingServed: livingServedFor(living, grade),
      livingGrades: living ? living.grades : [],
    }),
  );
}

const G4 = getTopicsForGrade(4);

describe('default switches: Grade 4 has no Living Maths entry point', () => {
  it('no map, no topic line, no chapter markers, no lesson route', () => {
    set(undefined);
    expect(livingAvailability(4)).toBeNull();
    expect(livingAvailabilityByGrade().map((m) => m.grade)).toEqual([5]);
    for (const t of G4) {
      expect(livingForTopic(t.id), t.id).toBeNull();
      expect(livingServesNode(t.id), t.id).toBe(false);
    }
  });

  it('no Learn card for a Grade 4 child, the same card as before for Grade 5', () => {
    set(undefined);
    const living = learnPageLiving();
    expect(living).toEqual({ grades: [5], served: { 5: livingAvailability(5)?.served } });
    expect(livingServedFor(living, 4)).toBeNull();
    expect(learnHtml(4)).not.toContain('data-testid="learn-living"');
    // Even a stray count is not drawn for a grade that is not open.
    const stray = renderToStaticMarkup(createElement(LearnHubView, { grade: 4, progress: null, livingServed: 900 }));
    expect(stray).not.toContain('data-testid="learn-living"');
    expect(learnHtml(5)).toContain('data-testid="learn-living"');
  });

  it('the Living Maths home has only the Grade 5 list, and a Grade 4 child is not given it', () => {
    set(undefined);
    const h = hubs();
    expect(h.map((x) => x.grade)).toEqual([5]);
    expect(hubForGrade(h, 4)).toBeNull();
    expect(hubForGrade(h, 5)?.grade).toBe(5);
    expect(hubForGrade(h, null)?.grade).toBe(5);
    const html = renderToStaticMarkup(createElement(LivingHome, { hubs: h }));
    expect(html).toMatch(/[\d,]+ Grade 5 questions have an animated explanation/);
    expect(html).not.toContain('data-node="gr4_');
  });

  it('no "Watch it move" row on a Grade 4 topic page', () => {
    set(undefined);
    for (const t of G4) {
      const node = TOPIC_TREE.find((n) => n.id === t.id);
      if (!node) continue;
      expect(buildTopicGroups(node).watch.filter((l) => l.kind === 'living'), t.id).toEqual([]);
    }
  });
});

describe('LIVING_GRADES=5,4: Grade 4 entry points appear with the census counts', () => {
  // With the Grade 4 gate (src/lib/living/g4Gate.ts), re-measured 1 Jan 2027: 1,107 before it, 977 with it;
  // 1,238 after the 319 G4B_ questions (261 of them served, 31 refused by the gate); 1,463 after the
  // 317 G4_C_ questions (225 served, 21 refused by the gate); 1,646 after the 287 G4D_ questions (183
  // served, 52 refused by the gate); the time board (clocks and calendars) then brought Grade 4 Time from
  // 8 to 89: 1,727. 169 Grade 5 questions moved down to Grade 4 on 2 Jan 2027 added 157 served
  // (operations 174 -> 207): 1,884 in the census, of which 18 are imported textbook questions the
  // map leaves out while AI_TEXTBOOK_SERVE is off (equations' 2 new ones among them): 1,866 of 3,143.
  // Raised on branch r43-lm-g4 (census notes in src/lib/__tests__/livingCensusG4.test.ts): 1,872 of 3,143.
  it('the Grade 4 map serves 1872, topic by topic as the census measured', () => {
    set('5,4');
    const map = livingAvailability(4);
    expect(map).not.toBeNull();
    if (!map) return;
    expect(map.served).toBe(1872);
    // Every Grade 4 topic now has something served (time too), so all its questions count.
    expect(map.questions).toBe(3143);
    expect(livingAvailabilityByGrade().map((m) => m.grade)).toEqual([4, 5]);
    expect(livingForTopic('gr4_operations')?.served).toBe(207);
    expect(livingForTopic('gr4_equations')?.served).toBe(136);
    expect(livingForTopic('gr4_time')?.served).toBe(89);
    for (const t of G4) expect(livingServesNode(t.id), t.id).toBe(true);
  });

  it('Grade 5 is the same as with the default switches', () => {
    set(undefined);
    const before = livingAvailability(5);
    const beforeHub = livingHubData(before);
    set('5,4');
    expect(livingAvailability(5)).toEqual(before);
    expect(livingHubData(livingAvailability(5))).toEqual(beforeHub);
  });

  it('the Learn card and the Living Maths home show a Grade 4 child its own count and list', () => {
    set('5,4');
    const living = learnPageLiving();
    expect(livingServedFor(living, 4)).toBe(1872);
    const html = learnHtml(4);
    expect(html).toContain('data-testid="learn-living"');
    expect(html).toContain('1,872 questions with an animated explanation');
    const g4 = hubForGrade(hubs(), 4);
    expect(g4?.grade).toBe(4);
    expect(g4?.served).toBe(1872);
    const listed = g4 ? g4.families.flatMap((f) => f.topics.map((t) => t.nodeId)) : [];
    expect(listed.length).toBe(20);
    for (const id of listed) expect(id).toMatch(/^gr4_/);
    for (const t of g4 ? g4.families.flatMap((f) => f.topics) : []) {
      const node = TOPIC_TREE.find((n) => n.id === t.nodeId);
      expect(node?.grade, t.nodeId).toBe(4);
      expect(t.practiceHref, t.nodeId).toBe(node ? practiceUrlForNode(node) : '');
      // Its lessons to watch are Grade 4 lessons of that very topic: nothing of Grade 5 leaks in.
      for (const l of t.lessons) expect(l.node, `${t.nodeId}: ${l.questionId}`).toBe(t.nodeId);
    }
    // The showcase gives most Grade 4 topics a lesson to watch (src/lib/living/showcase.ts).
    const withLessons = g4 ? g4.families.flatMap((f) => f.topics).filter((t) => t.lessons.length > 0) : [];
    expect(withLessons.length).toBeGreaterThanOrEqual(15);
    // And the Grade 5 list has no Grade 4 lesson.
    const g5 = hubForGrade(hubs(), 5);
    for (const t of g5 ? g5.families.flatMap((f) => f.topics) : []) for (const l of t.lessons) expect(l.node).toMatch(/^gr5_/);
  });

  it('a Grade 4 topic page with a showcase lesson gets "Watch it move" rows for Grade 4 lessons only', () => {
    set('5,4');
    let rows = 0;
    for (const t of G4) {
      const node = TOPIC_TREE.find((n) => n.id === t.id);
      if (!node) continue;
      const living = buildTopicGroups(node).watch.filter((l) => l.kind === 'living');
      for (const l of living) {
        rows++;
        expect(l.href, t.id).toMatch(/^\/learn\/living\/(G4A_|Q_CH)/);
      }
    }
    expect(rows).toBeGreaterThanOrEqual(15);
  });

  it('LIVING_MATHS=off still empties every grade', () => {
    set('5,4', 'off');
    expect(livingAvailability(4)).toBeNull();
    expect(livingAvailability(5)).toBeNull();
    expect(learnPageLiving()).toBeNull();
    expect(hubs()).toEqual([]);
    for (const t of G4) expect(livingServesNode(t.id), t.id).toBe(false);
  });

  it('LIVING_GRADES=4 alone closes Grade 5', () => {
    set('4');
    expect(livingAvailability(5)).toBeNull();
    expect(livingForTopic('gr5_equations')).toBeNull();
    expect(livingServesNode('gr5_equations')).toBe(false);
    expect(livingAvailability(4)?.served).toBe(1872);
  });
});
