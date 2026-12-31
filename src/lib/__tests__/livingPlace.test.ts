import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { keyedIs, writesOf } from '@/lib/living/lessonParts';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { cursorsOf } from '@/lib/living/scene';
import { keyedNumber, parseArith, placeFromLesson, PLACE_NODES } from '@/lib/living/place/fromLesson';
import { missTextProblems, placeProblems } from '@/lib/living/place/checks';
import { buildChartScene, buildColumnScene, buildSlideScene, dec } from '@/lib/living/place/build';
import { decStr, digitsOf, formatDec, parseDec, shift, spoken, spokenNumbers } from '@/lib/living/place/num';
import { placeLayout } from '@/lib/living/place/layout';
import { placeBoardAt, type PlaceScene } from '@/lib/living/place/types';

interface BankRow {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

function keyed(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

function chapter(node: string): BankRow[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', node + '.json'), 'utf8')) as BankRow[];
}

const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;

/** Scenes made at the time of writing (27 Dec 2026), as floors: a drop means something broke. */
const FLOORS: Record<string, number> = {
  gr5_placevalue: 150,
  gr5_operations1: 60,
  gr5_operations2: 65,
  gr5_decimals: 45,
};

function clone(scene: PlaceScene): PlaceScene {
  return JSON.parse(JSON.stringify(scene)) as PlaceScene;
}

describe('place-value board: every question with a lesson in its chapters', () => {
  let total = 0;
  let lessons = 0;
  for (const node of Array.from(PLACE_NODES)) {
    it(node, () => {
      let withLesson = 0;
      let made = 0;
      let handback = 0;
      for (const row of chapter(node)) {
        const lesson = LESSONS[row.id];
        if (!lesson) continue;
        withLesson += 1;
        const living = placeFromLesson(row.id, lesson.beats, keyed(row));
        if (!living) continue;
        made += 1;
        const scene = living.scene;
        expect(scene.board).toBe('place');
        expect(placeProblems(scene), row.id).toEqual([]);
        if (scene.ends === 'answer') {
          // The scene's answer is the keyed answer, exactly.
          const k = keyedNumber(keyed(row));
          expect(k && decStr(k), row.id).toBe(scene.answer.value);
          expect(keyedIs(keyed(row), Number(scene.answer.value)), row.id).toBe(true);
          expect(living.after, row.id).toEqual([]);
        } else {
          // It stops at a value the lesson itself writes, and the lesson's own ending follows.
          handback += 1;
          expect(living.after.length, row.id).toBeGreaterThan(0);
          // (a sum the lesson works, a label such as "Face value of 8 = 8", or a number written on its own line).
          const written = writesOf(lesson.beats).some((w) => {
            const a = parseArith(w.text);
            if (a) return decStr(a.result) === scene.answer.value;
            const label = /(?:=|^)\s*([\d,.]+)\s*$/.exec(w.text);
            const v = label ? parseDec(label[1]) : null;
            return !!v && decStr(v) === scene.answer.value;
          });
          expect(written, row.id + ' hands back at a value the lesson writes').toBe(true);
        }
        // What the player runs: one beat per frame, at most two turns, kind words only.
        const plan = livingPlan(living);
        expect(plan.parts.filter((p) => p === 'scene').length).toBe(cursorsOf(scene).length);
        const asks = scene.lines.flatMap((l) => l.frames).filter((f) => f.ask);
        expect(asks.length).toBeLessThanOrEqual(2);
        for (const line of livingSpokenLines(plan).slice(living.intro.length)) expect(FORBIDDEN.test(line), line).toBe(false);
        // A phone: at most 10 columns, cells at least 28 px wide at 390 px.
        expect(placeLayout(scene, 358).width).toBeLessThanOrEqual(366);
      }
      console.log(`place board, ${node}: ${made} scenes of ${withLesson} questions with a lesson (${handback} hand back to the lesson)`);
      total += made;
      lessons += withLesson;
      expect(made).toBeGreaterThanOrEqual(FLOORS[node]);
    });
  }
  it('coverage in all four chapters', () => {
    console.log(`place board: ${total} of ${lessons}`);
    expect(total).toBeGreaterThanOrEqual(320);
  });
});

describe('place-value generator', () => {
  it('subtracts with borrowing, and checks by adding back (3911 − 2165)', () => {
    const s = buildColumnScene({ id: 't', op: '−', terms: [dec('3911'), dec('2165')] });
    expect(s).not.toBeNull();
    if (!s) return;
    expect(placeProblems(s)).toEqual([]);
    expect(s.answer.value).toBe('1746');
    const says = s.lines.flatMap((l) => l.frames.map((f) => f.say)).join(' ');
    expect(says).toContain('Borrow 1 ten from the tens');
    expect(says).toContain('11 take away 5 is 6');
    // The first regroup has the counters close-up and the child's turn.
    const first = s.lines.flatMap((l) => l.frames).find((f) => f.marks?.length);
    expect(first?.zoom).toEqual({ kind: 'borrow', high: 1 });
    expect(first?.ask?.choices[0]).toBe('Borrow from the tens');
  });

  it('borrows across zeros: a zero that passes the borrow on ends at 9 (7,00,481 − 25,276)', () => {
    const s = buildColumnScene({ id: 't', op: '−', terms: [dec('700481'), dec('25276')] });
    expect(s && placeProblems(s)).toEqual([]);
    expect(s?.answer.value).toBe('675205');
  });

  it('adds with carrying, up to four numbers', () => {
    const s = buildColumnScene({ id: 't', op: '+', terms: [dec('1234'), dec('2341'), dec('3412'), dec('4123')] });
    expect(s && placeProblems(s)).toEqual([]);
    expect(s?.answer.value).toBe('11110');
    expect(buildColumnScene({ id: 't', op: '+', terms: [dec('100'), dec('200'), dec('300'), dec('400'), dec('500')] })).toBeNull();
  });

  it('lines decimals up on the point, with zeros filling the empty places (15 − 7.25)', () => {
    const s = buildColumnScene({ id: 't', op: '−', terms: [dec('15'), dec('7.25')] });
    expect(s && placeProblems(s)).toEqual([]);
    expect(s?.answer.value).toBe('7.75');
    expect(s?.rows[0].cells.map((c) => c.digit)).toEqual([1, 5, 0, 0]);
  });

  it('multiplies a long number by one digit, and checks with the parts (347 × 6)', () => {
    const s = buildColumnScene({ id: 't', op: '×', terms: [dec('347'), dec('6')] });
    expect(s && placeProblems(s)).toEqual([]);
    expect(s?.answer.value).toBe('2082');
    // Long × long, × by a power of ten and decimals are not column sums on this board.
    expect(buildColumnScene({ id: 't', op: '×', terms: [dec('347'), dec('46')] })).toBeNull();
    expect(buildColumnScene({ id: 't', op: '×', terms: [dec('347'), dec('10')] })).toBeNull();
    expect(buildColumnScene({ id: 't', op: '×', terms: [dec('3.5'), dec('4')] })).toBeNull();
  });

  it('slides digits for × and ÷ by 10, 100, 1000; the point stays', () => {
    for (const [n, by, want] of [['3.25', 2, '325'], ['57', -1, '5.7'], ['0.075', 2, '7.5'], ['54', -3, '0.054'], ['46', 2, '4600']] as const) {
      const s = buildSlideScene({ id: 't', number: dec(n), by });
      expect(s, n).not.toBeNull();
      if (!s) continue;
      expect(placeProblems(s), n).toEqual([]);
      expect(s.answer.value).toBe(want);
    }
    expect(buildSlideScene({ id: 't', number: dec('5'), by: 4 })).toBeNull();
  });

  it('shows a place value in the chart and checks it with the expanded form', () => {
    const s = buildChartScene({ id: 't', number: dec('13773'), steps: [{ kind: 'value', place: 1 }], ends: 'answer' });
    expect(s && placeProblems(s)).toEqual([]);
    expect(s?.answer.value).toBe('70');
    const end = s ? placeBoardAt(s, { line: s.lines.length - 1, frame: s.lines[s.lines.length - 1].frames.length - 1 }) : null;
    expect(end?.expand?.parts).toEqual(['10000', '3000', '700', '70', '3']);
    expect(end?.expand?.lit).toBe(3);
  });

  it('refuses a column sum that is not worth a written method or would go negative', () => {
    expect(buildColumnScene({ id: 't', op: '+', terms: [dec('12'), dec('4')] })).toBeNull();
    expect(buildColumnScene({ id: 't', op: '−', terms: [dec('300'), dec('700')] })).toBeNull();
  });
});

describe('place-value truth rules catch broken scenes', () => {
  const good = buildColumnScene({ id: 't', op: '−', terms: [dec('3911'), dec('2165')] }) as PlaceScene;
  const sum = buildColumnScene({ id: 't', op: '+', terms: [dec('4905'), dec('17638')] }) as PlaceScene;
  const slide = buildSlideScene({ id: 't', number: dec('3.25'), by: 2 }) as PlaceScene;

  it('a digit of the answer changed', () => {
    const bad = clone(good);
    const res = bad.rows.find((r) => r.role === 'result') as PlaceScene['rows'][number];
    res.cells[0].digit = (res.cells[0].digit + 1) % 10;
    expect(placeProblems(bad).length).toBeGreaterThan(0);
  });

  it('a borrow mark that says the wrong thing', () => {
    const bad = clone(good);
    const f = bad.lines.flatMap((l) => l.frames).find((x) => x.marks?.length);
    if (f?.marks) f.marks[0].text = '5';
    expect(placeProblems(bad).join(' ')).toMatch(/mark says|holds/);
  });

  it('a carry left out', () => {
    const bad = clone(sum);
    const f = bad.lines.flatMap((l) => l.frames).find((x) => x.marks?.length);
    if (f) delete f.marks;
    expect(placeProblems(bad).join(' ')).toMatch(/carry/);
  });

  it('a slide that moves a digit the wrong number of places', () => {
    const bad = clone(slide);
    const f = bad.lines.flatMap((l) => l.frames).find((x) => x.from && Object.keys(x.from).length > 0 && x.show?.length === 1);
    const key = f?.from ? Object.keys(f.from)[0] : undefined;
    if (f?.from && key) f.from[key] = [bad.rows[0].cells[bad.rows[0].cells.length - 1].id];
    expect(placeProblems(bad).join(' ')).toMatch(/slide/);
  });

  it('a forbidden word, a missing ring, a number that is not on the board', () => {
    const a = clone(good);
    a.lines[0].frames[0].say = 'That is wrong.';
    expect(placeProblems(a).join(' ')).toMatch(/forbidden/);
    const b = clone(good);
    b.lines.forEach((l) => l.frames.forEach((f) => { delete f.ring; }));
    expect(placeProblems(b).join(' ')).toMatch(/ringed/);
    const c = clone(good);
    c.lines[0].frames[0].say = 'Write 4,321 here.';
    expect(placeProblems(c).join(' ')).toMatch(/not on the board/);
  });

  it('a miss note that is not true', () => {
    expect(missTextProblems('4 + 5 = 9, not 1')).toEqual([]);
    expect(missTextProblems('4 + 5 = 8, not 1').length).toBeGreaterThan(0);
    expect(missTextProblems('3.25 ÷ 100 = 0.0325, smaller')).toEqual([]);
    expect(missTextProblems('3.25 × 100 = 325, smaller').length).toBeGreaterThan(0);
  });
});

describe('place-value lesson reading', () => {
  it('reads a keyed answer only when it is one plain number', () => {
    expect(keyedNumber('₹4,54,321') && decStr(keyedNumber('₹4,54,321') as NonNullable<ReturnType<typeof keyedNumber>>)).toBe('454321');
    expect(keyedNumber('16 runs') && decStr(keyedNumber('16 runs') as NonNullable<ReturnType<typeof keyedNumber>>)).toBe('16');
    expect(keyedNumber('Rs. 51.05') && decStr(keyedNumber('Rs. 51.05') as NonNullable<ReturnType<typeof keyedNumber>>)).toBe('51.05');
    for (const t of ['None of these', 'ten lakh tens', '4 crore 60 lakh', 'less by 9900', '₹15,225 and the observation is not correct', '(x + 70)']) {
      expect(keyedNumber(t), t).toBeNull();
    }
  });

  it('reads single-operation lines that are true, and nothing else', () => {
    expect(parseArith('3,911 − 2,165 = 1,746')?.op).toBe('−');
    expect(parseArith('₹1,000 − ₹790 = ₹210')?.result && decStr((parseArith('₹1,000 − ₹790 = ₹210') as NonNullable<ReturnType<typeof parseArith>>).result)).toBe('210');
    expect(parseArith('3 + 4 × 2 = 11')).toBeNull(); // two operations: the expressions board
    expect(parseArith('5 + 9 = 15')).toBeNull(); // not true
    expect(parseArith('70,000 ÷ 80 = 7,000 ÷ 8')).toBeNull();
    expect(parseArith('2,625 ÷ 4 = 656.25')).toBeNull(); // long division
    expect(parseArith('57 ÷ 10 = 5.7')?.op).toBe('÷');
  });

  it('gives no scene to a lesson that states its answer before the working', () => {
    const beats: TeachBeat[] = [
      { say: 'The answer is 1,746.', board: [{ op: 'write', id: 'a', text: '1746', tone: 'answer' }] },
      { say: 'Here is why.', board: [{ op: 'write', id: 'w', text: '3911 − 2165 = 1746' }] },
    ];
    expect(placeFromLesson('trap', beats, '1746')).toBeNull();
  });
});

describe('place-value numbers', () => {
  it('writes Indian commas and says lakhs and crores', () => {
    expect(formatDec(dec('1234567'))).toBe('12,34,567');
    expect(formatDec(dec('30004567'))).toBe('3,00,04,567');
    expect(spoken(dec('675205'))).toBe('6 lakh 75 thousand 205');
    expect(spoken(dec('700000'))).toBe('7 lakh');
    expect(spoken(dec('99999'))).toBe('99,999');
    expect(spokenNumbers('So 7 lakh take away 40,000 is 6 lakh 60 thousand.').map(decStr)).toEqual(['700000', '40000', '660000']);
  });

  it('keeps digits exact', () => {
    expect(decStr(shift(dec('3.25'), 2))).toBe('325');
    expect(decStr(shift(dec('54'), -3))).toBe('0.054');
    expect(digitsOf(dec('0.054')).map((d) => d.digit)).toEqual([0, 0, 5, 4]);
    expect(parseDec('1,,000')).toBeNull();
    expect(parseDec('12.')).toBeNull();
  });
});
