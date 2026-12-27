import { describe, expect, it } from 'vitest';
import { evaluate, solveLinear, tokensToText } from '@/lib/living/equation';
import { allCursors, boardAt, type FlowScene } from '@/lib/living/flow';
import { REFERENCE_FLOW } from '@/lib/living/scenes/referenceFlow';

const SCENES: FlowScene[] = [REFERENCE_FLOW];
const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;

for (const scene of SCENES) {
  describe('flow scene ' + scene.id, () => {
    const { variable, value } = scene.check;
    const noteIds = new Set<string>();

    scene.lines.forEach((line, l) => {
      const ids = line.tokens.map((t) => t.id);
      const above = l > 0 ? new Set(scene.lines[l - 1].tokens.map((t) => t.id)) : new Set<string>();

      it('line ' + l + ' is written exactly as its tokens', () => {
        expect(tokensToText(line.tokens)).toBe(line.text);
        expect(new Set(ids).size).toBe(ids.length);
      });

      it('line ' + l + ' is true at the answer and has it as its only solution', () => {
        const [left, right] = line.text.split('=');
        expect(evaluate(left, variable, value)).toBeCloseTo(evaluate(right, variable, value), 9);
        expect(solveLinear(line.text, variable)).toBeCloseTo(value, 9);
      });

      it('line ' + l + ' shows every token exactly once, and its moves point at real things', () => {
        const shown: string[] = [];
        const notesSoFar = new Set<string>();
        for (const frame of line.frames) {
          expect(frame.say).not.toMatch(FORBIDDEN);
          for (const note of frame.notes ?? []) {
            expect(noteIds.has(note.id), 'note ids are unique in the scene: ' + note.id).toBe(false);
            noteIds.add(note.id);
            notesSoFar.add(note.id);
            if (note.place === 'slot') expect(ids, note.id + ' sits over a token of this line').toContain(note.at);
            if (note.place === 'above') expect(above.has(note.at), note.id + ' sits over a token of the line above').toBe(true);
            if (note.place === 'under') expect(['left', 'right']).toContain(note.at);
            for (const s of note.from ?? []) {
              if (s.startsWith('note:')) expect(noteIds.has(s.slice(5)), s + ' exists').toBe(true);
              else expect(above.has(s), s + ' is on the line above').toBe(true);
            }
          }
          for (const id of frame.show ?? []) {
            expect(ids, id + ' is a token of this line').toContain(id);
            shown.push(id);
            const sources = frame.from?.[id];
            if (!sources && l > 0) {
              expect(above.has(id), id + ' has no source, so it must come straight down from the line above').toBe(true);
            }
            for (const s of sources ?? []) {
              if (s.startsWith('note:')) expect(noteIds.has(s.slice(5)), s + ' exists by now').toBe(true);
              else expect(above.has(s), s + ' is on the line above').toBe(true);
            }
          }
          for (const s of frame.strike ?? []) {
            if (s.startsWith('note:')) expect(noteIds.has(s.slice(5))).toBe(true);
            else expect(above.has(s), s + ' can be crossed out on the line above').toBe(true);
          }
          for (const id of frame.lift ?? []) expect(above.has(id), id + ' can light up on the line above').toBe(true);
          for (const id of frame.focus ?? []) expect(shown, id + ' is showing when lit').toContain(id);
          for (const a of frame.arcs ?? []) {
            for (const id of [a.from, ...a.to]) expect(above.has(id)).toBe(true);
          }
          if (frame.ask) {
            const ask = frame.ask;
            expect(ask.answer).toBeGreaterThanOrEqual(0);
            expect(ask.answer).toBeLessThan(ask.choices.length);
            for (const line2 of [ask.ifNot, ...Object.values(ask.replies ?? {})]) expect(line2).not.toMatch(FORBIDDEN);
            for (const c of Object.keys({ ...ask.replies, ...ask.lopsided }).map(Number)) {
              expect(c !== ask.answer && c < ask.choices.length).toBe(true);
            }
          }
        }
        expect([...shown].sort()).toEqual([...ids].sort());
      });

      it('line ' + l + ': every working note equals the term it becomes', () => {
        for (const frame of line.frames) {
          for (const note of frame.notes ?? []) {
            if (note.kind !== 'value') continue;
            const target = line.tokens.find((t) => t.id === note.at);
            expect(target?.kind).toBe('term');
            if (target?.kind !== 'term') continue;
            for (const x of [0, 1, 2, 7]) {
              const want = (target.sign === '−' ? -1 : 1) * evaluate(target.body, variable, x);
              expect(evaluate(note.text, variable, x), note.text + ' = ' + target.sign + target.body).toBeCloseTo(want, 9);
            }
          }
        }
      });
    });

    it('the board can be worked out at every frame, and ends with the answer ringed', () => {
      const cursors = allCursors(scene);
      for (const c of cursors) {
        const board = boardAt(scene, c);
        expect(board.visible.length).toBe(c.line + 1);
      }
      const end = boardAt(scene, cursors[cursors.length - 1]);
      expect(end.ring).toBe(true);
      expect(scene.lines[scene.lines.length - 1].text).toBe(variable + ' = ' + value);
      // Working notes are all used up by the end; notes about earlier lines stay.
      for (const { note } of Array.from(end.notes.values())) expect(note.place).not.toBe('slot');
    });
  });
}
