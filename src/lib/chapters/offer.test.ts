import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { chapterById, chapterCounts, chapterFor, chaptersForNode, type ChapterQuestion } from '@/lib/chapters';
import {
  CHAPTER_GRADES,
  chapterChoicesFrom,
  chapterForPractice,
  chaptersOfferedFor,
  practiceHrefWithChapter,
} from '@/lib/chapters/offer';

describe('where chapters are offered', () => {
  it('is Grade 5 only in this release', () => {
    expect(CHAPTER_GRADES).toEqual([5]);
  });

  it('offers a Grade 5 topic its chapters in teaching order', () => {
    const list = chaptersOfferedFor('gr5_fractions');
    expect(list.map((c) => c.id)).toEqual(chaptersForNode('gr5_fractions').map((c) => c.id));
    expect(list.length).toBe(5);
    expect(chaptersOfferedFor('gr5_divisibility').length).toBe(2);
  });

  it('offers nothing for Grade 4 (still mapped), a one-chapter topic, another grade or an unknown node', () => {
    expect(chaptersForNode('gr4_fractions').length).toBeGreaterThan(1); // the map itself is untouched
    expect(chaptersOfferedFor('gr4_fractions')).toEqual([]);
    expect(chaptersOfferedFor('gr4_squares')).toEqual([]);
    expect(chaptersOfferedFor('gr5_triangles')).toEqual([]); // one chapter: nothing to pick
    expect(chaptersOfferedFor('gr6_algebra')).toEqual([]);
    expect(chaptersOfferedFor('nope')).toEqual([]);
  });
});

describe('the chapter parameter of a practice request', () => {
  it('is honoured for a chapter of the very topic being practised', () => {
    expect(chapterForPractice('grade5', 'fraction', 'gr5_fractions.of')).toBe(chapterById('gr5_fractions.of'));
    // The key is matched as the picker matches it: trimmed, any case.
    expect(chapterForPractice('grade5', ' Fraction ', 'gr5_fractions.of')?.id).toBe('gr5_fractions.of');
    expect(chapterForPractice('grade5', 'hcf', 'gr5_hcflcm.lcm')?.id).toBe('gr5_hcflcm.lcm');
  });

  it('is ignored when empty, too long or unknown', () => {
    expect(chapterForPractice('grade5', 'fraction', null)).toBeNull();
    expect(chapterForPractice('grade5', 'fraction', '')).toBeNull();
    expect(chapterForPractice('grade5', 'fraction', 'gr5_fractions.nope')).toBeNull();
    expect(chapterForPractice('grade5', 'fraction', 'gr5_fractions.of' + 'x'.repeat(100))).toBeNull();
  });

  it('is ignored when the chapter belongs to another topic', () => {
    expect(chapterForPractice('grade5', 'fraction', 'gr5_decimals.basics')).toBeNull();
    expect(chapterForPractice('grade5', 'decimal', 'gr5_fractions.of')).toBeNull();
    // Whole-grade practice (no topic key) never keeps to a chapter.
    expect(chapterForPractice('grade5', '', 'gr5_fractions.of')).toBeNull();
    expect(chapterForPractice('grade6', 'fraction', 'gr5_fractions.of')).toBeNull();
  });

  it('is ignored for Grade 4 and for a one-chapter topic', () => {
    const g4 = chaptersForNode('gr4_fractions')[0];
    expect(chapterForPractice('ch07-08', '', g4.id)).toBeNull();
    const g4keyed = chaptersForNode('gr4_squares')[0];
    expect(chapterForPractice('grade4', 'square', g4keyed.id)).toBeNull();
    const single = chaptersForNode('gr5_triangles')[0];
    expect(chapterForPractice('grade5', 'triangle', single.id)).toBeNull();
  });
});

describe('the rows of the chapter list', () => {
  it('keeps teaching order, leaves out empty chapters and needs two rows', () => {
    const list = chaptersForNode('gr5_fractions');
    const counts = list.map((chapter, i) => ({ chapter, count: i === 1 ? 0 : 10 + i }));
    const rows = chapterChoicesFrom('gr5_fractions', counts)!;
    expect(rows.map((r) => r.id)).toEqual(list.filter((_, i) => i !== 1).map((c) => c.id));
    expect(rows[0]).toEqual({ id: list[0].id, name: list[0].name, blurb: list[0].blurb, order: 1, count: 10 });

    const onlyOne = list.map((chapter, i) => ({ chapter, count: i === 0 ? 5 : 0 }));
    expect(chapterChoicesFrom('gr5_fractions', onlyOne)).toBeNull();
    expect(chapterChoicesFrom('gr4_fractions', chaptersForNode('gr4_fractions').map((chapter) => ({ chapter, count: 9 })))).toBeNull();
  });

  it('builds the practice link with the chapter, keeping the query string', () => {
    expect(practiceHrefWithChapter('/practice/grade5?subTopic=fraction', 'gr5_fractions.of')).toBe(
      '/practice/grade5?subTopic=fraction&chapter=gr5_fractions.of',
    );
    expect(practiceHrefWithChapter('/practice/grade5?subTopic=fraction&sample=true', 'gr5_fractions.of')).toBe(
      '/practice/grade5?subTopic=fraction&sample=true&chapter=gr5_fractions.of',
    );
    expect(practiceHrefWithChapter('/practice/ch11', 'a.b')).toBe('/practice/ch11?chapter=a.b');
  });
});

describe('classification speed (the chapter path classifies the whole topic per request)', () => {
  it('classifies the biggest Grade 5 topic quickly', () => {
    const dir = path.join(process.cwd(), 'data', 'bank', 'grade5');
    const rows: Array<ChapterQuestion & { node?: string }> = [];
    for (const file of readdirSync(dir)) {
      if (file.endsWith('.json')) rows.push(...JSON.parse(readFileSync(path.join(dir, file), 'utf8')));
    }
    const sizes = new Map<string, number>();
    for (const r of rows) if (r.node) sizes.set(r.node, (sizes.get(r.node) ?? 0) + 1);
    const biggest = Array.from(sizes.entries()).sort((a, b) => b[1] - a[1])[0];
    // As the database row reads (nodeId, no `node`).
    const topic = rows
      .filter((r) => r.node === biggest[0])
      .map((r) => ({ nodeId: r.node, subTopic: r.subTopic, questionText: r.questionText, questionLatex: r.questionLatex }));

    const t0 = performance.now();
    const ids = topic.map((q) => chapterFor(q)?.id);
    const ms = performance.now() - t0;
    expect(ids.every((id) => typeof id === 'string')).toBe(true);
    expect(chapterCounts(biggest[0], topic).reduce((n, r) => n + r.count, 0)).toBe(topic.length);
    // Measured 33 ms cold for the 307 Grade 5 equations (29 Dec 2026, a busy laptop running
    // the test suite); the map's author measured 17 ms cold, 4 ms warm. The bound is loose
    // so a busy machine does not fail it.
    expect(ms).toBeLessThan(1000);
  });
});
