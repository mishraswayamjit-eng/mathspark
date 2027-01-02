import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { censusQuestions } from '../../../scripts/living/census';
import { livingLessonWithChapter } from '@/lib/living/registry';
import { framesOf } from '@/lib/living/bar/board';
import type { BarScene } from '@/lib/living/bar/types';
import { flyerBox, noteSlotBasis } from '@/components/living/bar/phoneLayout';
import { workWidth } from '@/components/living/tape/room';
import { SMALL_MIN_PX, smallPx } from '@/components/teach/board/geometry';

/**
 * The working drawn around the Living Maths pictures: the bar board's working note on a phone
 * and its flying copies, and the small writing on the lesson board the scenes hand back to.
 */

const LABEL_PX = (() => {
  const tokens = JSON.parse(readFileSync(path.join(process.cwd(), 'design', 'tokens.json'), 'utf8')) as {
    typography: { label: { $value: { fontSize: string } } };
  };
  return parseInt(tokens.typography.label.$value.fontSize, 10);
})();

function servedBarScenes(): Array<{ id: string; scene: BarScene }> {
  const out: Array<{ id: string; scene: BarScene }> = [];
  for (const q of censusQuestions(5, { grades: [4, 5] })) {
    if (q.board !== 'bar' || !q.beats) continue;
    const found = livingLessonWithChapter(q.node, q.id, q.beats, q.keyed, [4, 5]);
    if (found) out.push({ id: q.id, scene: found.lesson.scene as BarScene });
  }
  return out;
}

describe('bar board working on a phone', () => {
  const served = servedBarScenes();
  /** The phone working's type (BarBoard PHONE_WORK, text-heading). */
  const PHONE_PX = 22;

  it('the note slot asks for its widest note on one line, so a sum is never squeezed and broken beside the card (G5B_INTEREST_019)', () => {
    expect(served.length).toBeGreaterThan(0);
    let withNotes = 0;
    for (const { id, scene } of served) {
      const notes = framesOf(scene).flatMap((f) => (f.note ? [f.note.text] : []));
      const basis = noteSlotBasis(scene, PHONE_PX);
      if (notes.length === 0) {
        expect(basis, id).toBe(0);
        continue;
      }
      withNotes++;
      for (const n of notes) expect(basis, `${id}: ${n}`).toBeGreaterThanOrEqual(workWidth(n, PHONE_PX) + 28);
    }
    expect(withNotes).toBeGreaterThan(0);
    const interest = served.find((s) => s.id === 'G5B_INTEREST_019');
    expect(interest, 'G5B_INTEREST_019 is served by the bar board').toBeDefined();
    expect(noteSlotBasis(interest!.scene, PHONE_PX)).toBeGreaterThanOrEqual(workWidth('21500 ÷ 100', PHONE_PX) + 28);
  });

  it('a flying copy is as wide as its words and never starts off the board', () => {
    // A note wrapped in a 110px slot at the left: its 132px copy used to start at x = -11.
    const b = flyerBox({ x: 0, w: 110 }, 132, 326);
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.w).toBe(132);
    // At the right edge it is pulled back in; a copy wider than the board is the board's width.
    const r = flyerBox({ x: 300, w: 20 }, 120, 326);
    expect(r.x + r.w).toBeLessThanOrEqual(326);
    expect(flyerBox({ x: 10, w: 20 }, 500, 326)).toEqual({ x: 0, w: 326 });
    // A copy that fits stays centred where it was.
    expect(flyerBox({ x: 100, w: 80 }, 40, 326)).toEqual({ x: 100, w: 80 });
  });
});

describe('lesson board small writing', () => {
  it('is never under the label type token (notes such as "one piece: 20%" and "cost price")', () => {
    expect(SMALL_MIN_PX).toBe(LABEL_PX);
    for (const base of [16, 20, 21.5, 24, 30, 44]) expect(smallPx(base)).toBeGreaterThanOrEqual(LABEL_PX);
    // It still grows with a big board.
    expect(smallPx(44)).toBe(26);
  });
});
