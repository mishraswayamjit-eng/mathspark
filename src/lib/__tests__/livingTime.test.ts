/**
 * The time board (src/lib/living/time/; design/living-maths/boards/time.md).
 *
 *  1. Calendar truth: weekdays, month lengths, leap years, adding days and days between dates,
 *     checked day by day against an independent method (JavaScript's own Date, in UTC).
 *  2. Clock truth: strict reading of times, the 12- and 24-hour clocks, hop labels.
 *  3. The ledger's sums are read back and checked (a false sum is caught).
 *  4. The two routes to an answer (solve, solveAgain) agree over sweeps of every shape.
 *  5. Census: every question the time board serves in Grade 4 and Grade 5 passes the board's truth
 *     rules (and Grade 4's gate), ends on the keyed answer, and folds into a board at every move.
 *     Served counts are pinned per grade and per shape.
 *  6. What it refuses, and why.
 */

import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';
import { livingLessonWithChapter, boardOf } from '@/lib/living/registry';
import { g4GateProblems } from '@/lib/living/g4Gate';
import { cursorsOf } from '@/lib/living/scene';
import {
  addDays, daysBetween, isLeap, monthLength, weekdayFromAnchor, weekdayOf, zellerWeekday, type CalDate,
} from '@/lib/living/time/calendar';
import { format12, format24, hopLabel, hopMinutes, parseTime } from '@/lib/living/time/clock';
import { ledgerProblem, timeProblems } from '@/lib/living/time/checks';
import { solve, solveAgain, sameAnswer } from '@/lib/living/time/solve';
import { keyAs, timeFromLesson, whyNotTime } from '@/lib/living/time/fromLesson';
import { CHAR_W, LABEL_PX, SIDE_CHAR_W, ledgerRows, timeBoardAt, timeLayout, weeksLabel, weeksParts, weeksStacked } from '@/lib/living/time/board';
import { buildDaysBetween, buildWeekdayAfter } from '@/lib/living/time/buildCalendar';
import { buildTogether } from '@/lib/living/time/buildClock';
import type { TimeScene, TimeSpec } from '@/lib/living/time/types';

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const DAY_MS = 86400000;

/** A small fixed pseudo-random sequence, so the sweeps are the same on every run. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('calendar truth, against Date in UTC', () => {
  it('weekday and month length of every day from 1800 to 2200', () => {
    let checked = 0;
    for (let y = 1800; y <= 2200; y++) {
      for (let m = 1; m <= 12; m++) {
        const len = utc(y, m + 1, 0).getUTCDate();
        expect(monthLength(y, m), `${y}-${m}`).toBe(len);
        for (let d = 1; d <= len; d++) {
          const w = utc(y, m, d).getUTCDay();
          if (weekdayOf(y, m, d) !== w || zellerWeekday(y, m, d) !== w) throw new Error(`${y}-${m}-${d}: ${weekdayOf(y, m, d)} / ${zellerWeekday(y, m, d)} / ${w}`);
          checked += 1;
        }
      }
    }
    expect(checked).toBe(146462);
  });

  it('leap years: every 4th, not every 100th, every 400th', () => {
    for (let y = 1600; y <= 2400; y++) expect(isLeap(y), `${y}`).toBe(utc(y, 2, 29).getUTCMonth() === 1);
    expect([1900, 2000, 2024, 2100].map(isLeap)).toEqual([false, true, true, false]);
  });

  it('adding days and days between dates agree with Date', () => {
    const r = rng(17);
    for (let i = 0; i < 4000; i++) {
      const y = 1900 + Math.floor(r() * 200);
      const m = 1 + Math.floor(r() * 12);
      const d = 1 + Math.floor(r() * (monthLength(y, m) as number));
      const n = Math.floor(r() * 800);
      const a: CalDate = { year: y, month: m, day: d };
      const got = addDays(a, n);
      const want = new Date(utc(y, m, d).getTime() + n * DAY_MS);
      expect(got, `${y}-${m}-${d} + ${n}`).toEqual({ year: want.getUTCFullYear(), month: want.getUTCMonth() + 1, day: want.getUTCDate() });
      expect(daysBetween(a, got as CalDate)).toBe(n);
    }
  });

  it('with no year: refuses anything that crosses the end of February, and counts the rest like any year', () => {
    expect(addDays({ year: null, month: 2, day: 20 }, 3)).toBeNull();
    expect(addDays({ year: null, month: 1, day: 30 }, 5)).toBeNull();
    expect(daysBetween({ year: null, month: 2, day: 20 }, { year: null, month: 3, day: 5 })).toBeNull();
    expect(daysBetween({ year: null, month: 8, day: 15 }, { year: null, month: 10, day: 2 })).toBe(48);
    for (const y of [2001, 2004]) expect(Math.round((utc(y, 10, 2).getTime() - utc(y, 8, 15).getTime()) / DAY_MS)).toBe(48);
    expect(weekdayFromAnchor({ year: null, month: 10, day: 2 }, 3, { year: null, month: 11, day: 14 })).toBe(4);
  });
});

describe('clock truth', () => {
  it('reads times strictly', () => {
    expect(parseTime('9:30 pm')).toEqual({ minutes: 1290, format: '12' });
    expect(parseTime('9:30 p.m.')).toEqual({ minutes: 1290, format: '12' });
    expect(parseTime('12:05 am')).toEqual({ minutes: 5, format: '12' });
    expect(parseTime('12:00 pm')).toEqual({ minutes: 720, format: '12' });
    expect(parseTime('noon')).toEqual({ minutes: 720, format: '12' });
    expect(parseTime('09:45')).toEqual({ minutes: 585, format: '24' });
    expect(parseTime('21:20')).toEqual({ minutes: 1280, format: '24' });
    for (const bad of ['9:45', '13:00 pm', '0:30 am', '24:00', '9:60 am', 'quarter to 7', '9.30 pm', '7 pm']) expect(parseTime(bad), bad).toBeNull();
  });

  it('writes every minute of the day both ways and reads it back', () => {
    for (let m = 0; m < 1440; m++) {
      expect(parseTime(format12(m))?.minutes).toBe(m);
      expect(parseTime(format24(m))?.minutes).toBe(m);
    }
  });

  it('hop labels say their minutes', () => {
    for (let m = 1; m < 24 * 60; m++) expect(hopMinutes(hopLabel(m))).toBe(m);
  });
});

describe('the ledger is read back', () => {
  it('passes true lines', () => {
    for (const line of ['6 + 12 = 18', '365 = 52 × 7 + 1', '420 ÷ 60 = 7', '30 min + 6 h + 15 min = 6 h 45 min', '8:00 am + 5 h 30 min = 1:30 pm', '20 Feb 2024 + 14 days = 5 Mar 2024', '15 Aug + 48 days = 2 Oct']) {
      expect(ledgerProblem(line), line).toBeNull();
    }
  });
  it('catches false lines', () => {
    for (const line of ['6 + 12 = 17', '365 = 52 × 7 + 2', '30 min + 6 h + 15 min = 6 h 40 min', '8:00 am + 5 h 30 min = 1:20 pm', '20 Feb 2023 + 14 days = 5 Mar 2023', '15 Aug + 47 days = 2 Oct']) {
      expect(ledgerProblem(line), line).not.toBeNull();
    }
  });
});

describe('two routes to every answer agree', () => {
  const agree = (spec: TimeSpec) => {
    const a = solve(spec);
    const b = solveAgain(spec);
    if (a === null) return;
    expect(sameAnswer(a, b), JSON.stringify(spec)).toBe(true);
  };

  it('weekday from a date, the same date later, and the year it falls on a weekday', () => {
    const r = rng(5);
    for (let i = 0; i < 1500; i++) {
      const y = 1950 + Math.floor(r() * 100);
      const m = 1 + Math.floor(r() * 12);
      const d = 1 + Math.floor(r() * (monthLength(y, m) as number));
      const anchor: CalDate = { year: y, month: m, day: d };
      const w = weekdayOf(y, m, d);
      const t = addDays(anchor, Math.floor(r() * 360)) as CalDate;
      agree({ shape: 'weekdayAfter', anchor, anchorWeekday: w, target: t });
      agree({ shape: 'sameDateLater', anchor: m === 2 && d === 29 ? { ...anchor, day: 28 } : anchor, anchorWeekday: weekdayOf(y, m, m === 2 && d === 29 ? 28 : d), year: y + 1 + Math.floor(r() * 8) });
      agree({ shape: 'yearOnWeekday', anchor: m === 2 && d === 29 ? { ...anchor, day: 28 } : anchor, anchorWeekday: weekdayOf(y, m, m === 2 && d === 29 ? 28 : d), want: Math.floor(r() * 7) });
      agree({ shape: 'dateAfter', start: anchor, days: 1 + Math.floor(r() * 300) });
      agree({ shape: 'daysBetween', from: anchor, to: t, countFirst: r() < 0.5 });
      agree({ shape: 'fiveTimes', anchor, anchorWeekday: w });
    }
  });

  it('a month the question does not name, forward and back', () => {
    for (let a = 1; a <= 28; a++) for (let b = 1; b <= 28; b++) for (let w = 0; w < 7; w++) {
      if (a !== b) agree({ shape: 'weekdayAfter', anchor: { year: null, month: 0, day: a }, anchorWeekday: w, target: { year: null, month: 0, day: b } });
    }
  });

  it('weekdays in a month, days from today, clock shapes and changing units', () => {
    for (let len = 28; len <= 31; len++) for (let f = 0; f < 7; f++) for (let w = 0; w < 7; w++) agree({ shape: 'weekdayCount', length: len, first: f, want: w });
    for (let w = 0; w < 7; w++) for (let n = 1; n < 400; n += 7) agree({ shape: 'daysFromToday', weekday: w, days: n });
    for (let s = 0; s < 1440; s += 35) {
      for (const add of [5, 45, 125, 390, 725]) agree({ shape: 'arrival', start: s, startFormat: '12', add, keyFormat: '12' });
      for (const end of [0, 300, 719, 1000, 1439]) if (end !== s) agree({ shape: 'duration', start: s, end, format: '12' });
      agree({ shape: 'twentyFour', time: s, from: '12' });
      agree({ shape: 'twentyFour', time: s, from: '24' });
      agree({ shape: 'together', start: s, every: [12, 18] });
    }
    for (let set = 0; set < 720; set += 60) for (let at = set + 60; at < 1440; at += 120) for (const per of [2, 5, 30]) for (const gains of [true, false]) {
      agree({ shape: 'fastSlow', set, at, perHour: per, unit: per === 30 ? 'second' : 'minute', gains });
    }
    for (let b = 1; b < 30; b++) for (const sm of [0, 15, 59]) agree({ shape: 'convert', big: 'hour', bigCount: b, small: 'minute', smallCount: sm, toSmall: true, answerHms: false });
    for (let t = 60; t < 2000; t += 37) agree({ shape: 'convert', big: 'hour', bigCount: t, small: 'minute', smallCount: 0, toSmall: false, answerHms: true });
  });
});

describe('builders refuse what they cannot show truthfully', () => {
  it('a February with no year, an unnamed month past the 28th, a wait too long to step', () => {
    expect(buildDaysBetween('x', { shape: 'daysBetween', from: { year: null, month: 2, day: 20 }, to: { year: null, month: 3, day: 5 }, countFirst: false })).toBeNull();
    expect(buildWeekdayAfter('x', { shape: 'weekdayAfter', anchor: { year: null, month: 0, day: 5 }, anchorWeekday: 2, target: { year: null, month: 0, day: 30 } })).toBeNull();
    expect(buildTogether('x', { shape: 'together', start: 1410, every: [5, 8, 12] }, 'dogs')).toBeNull();
  });

  it('a scene whose question gives a weekday the calendar disagrees with is refused by the truth rules', () => {
    const scene = buildWeekdayAfter('x', { shape: 'weekdayAfter', anchor: { year: 2020, month: 1, day: 26 }, anchorWeekday: 1, target: { year: 2020, month: 8, day: 15 } });
    expect(scene).not.toBeNull();
    expect(timeProblems(scene as TimeScene).join(' ')).toMatch(/not a Monday on the calendar/);
  });
});

// ── Census ────────────────────────────────────────────────────────────────────

interface Served { q: CensusQuestion; scene: TimeScene; grade: number }

function servedByTime(grade: number): Served[] {
  const out: Served[] = [];
  for (const q of censusQuestions(grade, { grades: [4, 5] })) {
    if (q.board !== 'time' || !q.beats) continue;
    const found = livingLessonWithChapter(q.node, q.id, q.beats, q.keyed, [4, 5]);
    if (!found) throw new Error(`${q.id}: counted for the time board but not served`);
    out.push({ q, scene: found.lesson.scene as TimeScene, grade });
  }
  return out;
}

describe('type size', () => {
  it('LABEL_PX is the label type token (design/tokens.json typography.label)', () => {
    const tokens = JSON.parse(readFileSync(path.join(process.cwd(), 'design', 'tokens.json'), 'utf8')) as {
      typography: { label: { $value: { fontSize: string } } };
    };
    expect(`${LABEL_PX}px`).toBe(tokens.typography.label.$value.fontSize);
  });

  it('a long whole-weeks label with six days left puts the days on a row under the bar (Q_CH17_025)', () => {
    const k = { total: 1826, weeks: 260, left: 6 };
    const B = { x: 12, y: 0, w: 316, h: 0, stacked: weeksStacked(k, 316) };
    expect(B.stacked).toBe(true);
    const { bar, font, cells } = weeksParts(k, B);
    expect(bar!.w).toBe(316);
    expect(bar!.w - 12).toBeGreaterThanOrEqual(weeksLabel(k).length * CHAR_W * font);
    expect(cells.every((c) => c.y >= bar!.y + bar!.h && c.x >= 12)).toBe(true);
    // A short label still sits beside the days.
    expect(weeksStacked({ total: 17, weeks: 2, left: 3 }, 316)).toBe(false);
  });
});

describe('census: every served time scene', () => {
  const g4 = servedByTime(4);
  const g5 = servedByTime(5);
  const all = [...g4, ...g5];

  it('passes the truth rules, ends on the keyed answer, and (Grade 4) passes the gate', () => {
    for (const { q, scene, grade } of all) {
      expect(timeProblems(scene), q.id).toEqual([]);
      expect(boardOf(scene)?.board).toBe('time');
      expect(keyAs(scene.answer.kind, q.keyed), q.id).toEqual(scene.answer);
      const lesson = timeFromLesson(q.id, q.beats!, q.keyed, grade === 4 ? (q.node === 'gr4_factors' ? 'gr5_hcflcm' : 'gr5_measurement') : q.node);
      expect(lesson?.after ?? null, q.id).toEqual([]);
      if (grade === 4 && lesson) expect(g4GateProblems(lesson, q.beats!), q.id).toEqual([]);
    }
  });

  it('folds into a board at every move, inside the view box', () => {
    for (const { q, scene } of all) {
      const layout = timeLayout(scene);
      expect(layout.h, q.id).toBeLessThan(720);
      for (const box of [layout.side, layout.ledger, layout.page, layout.wheel, layout.weeks, layout.years, layout.line]) {
        if (!box) continue;
        expect(box.x >= 0 && box.x + box.w <= layout.w + 0.5 && box.y >= 0 && box.y + box.h <= layout.h, `${q.id} ${JSON.stringify(box)}`).toBe(true);
      }
      for (const c of cursorsOf(scene)) {
        const s = timeBoardAt(scene, c);
        if (s.card !== undefined) expect(s.card, q.id).toBe(scene.answerText);
      }
      // Type stays readable: the ledger shrinks a long line to fit (never under 13), the card never under 14.
      for (const l of scene.lines.flatMap((st) => st.frames).flatMap((f) => (f.ledger ? [f.ledger] : []))) {
        expect((layout.ledger.w - 8) / ((l.length + 3) * 0.6), `${q.id}: ${l}`).toBeGreaterThanOrEqual(13);
      }
      expect((layout.side.w - 14) / (scene.answerText.length * 0.56), `${q.id}: ${scene.answerText}`).toBeGreaterThanOrEqual(14);
      // And no label is drawn under the label type token (LABEL_PX): the layout makes room instead.
      const frames = scene.lines.flatMap((st) => st.frames);
      for (const f of frames) {
        if (f.ledger) {
          const parts = ledgerRows(f.ledger, !!f.tick, layout.ledger.w);
          parts.forEach((row, k) => {
            const tick = f.tick && k === parts.length - 1 ? 3 : 0;
            expect((layout.ledger.w - 8) / ((row.length + tick) * CHAR_W), `${q.id}: ${row}`).toBeGreaterThanOrEqual(LABEL_PX);
          });
        }
        for (const t of [f.note, f.card].filter((x): x is string => !!x)) {
          expect((layout.side.w - 14) / (t.length * SIDE_CHAR_W), `${q.id}: ${t}`).toBeGreaterThanOrEqual(LABEL_PX);
        }
        // The whole-weeks strip: its label fits its bar at LABEL_PX or more, and the left-over day
        // boxes stay inside the strip, clear of the bar ("260 weeks = 1820 days" with six days left).
        if (f.weeks) {
          const B = layout.weeks!;
          const { bar, font, cells } = weeksParts(f.weeks, B);
          expect(font, q.id).toBeGreaterThanOrEqual(LABEL_PX);
          if (bar) {
            const label = weeksLabel(f.weeks);
            expect(bar.w - 12, `${q.id}: ${label}`).toBeGreaterThanOrEqual(label.length * CHAR_W * font);
          }
          for (const c of cells) {
            expect(c.x >= B.x && c.x + c.w <= B.x + B.w && c.y >= B.y && c.y + c.h <= B.y + B.h, `${q.id} day box ${JSON.stringify(c)}`).toBe(true);
            if (bar) expect(c.x >= bar.x + bar.w || c.y >= bar.y + bar.h, `${q.id} day box over the bar`).toBe(true);
          }
        }
      }
      if (layout.line && !layout.line.stagger) {
        const labels = frames.flatMap((f) => [f.start?.tick, f.hop?.tick, f.hop?.label]).filter((t): t is string => !!t);
        for (const t of labels) expect(layout.line.hop, `${q.id}: ${t}`).toBeGreaterThanOrEqual(t.length * CHAR_W * LABEL_PX);
      }
      const end = timeBoardAt(scene, { line: 1, frame: scene.lines[1].frames.length - 1 });
      expect(end.tick, q.id).not.toBeNull();
      expect(end.card, q.id).toBe(scene.answerText);
    }
  });

  // Measured on 1 Jan 2027 (branch r41-lm-time); re-measured 2 Jan 2027 on rel-4-1 after the 50 authored
  // Grade 4 time questions (G4_C_): Grade 4 40 -> 88, no shape went down. A lower number means a board or a lesson changed:
  // find out why before lowering a pin. Raise them when the board grows.
  it('serves the pinned counts, by grade and shape', () => {
    const count = (xs: Served[]) => {
      const by: Record<string, number> = {};
      for (const x of xs) by[x.scene.spec.shape] = (by[x.scene.spec.shape] ?? 0) + 1;
      return by;
    };
    expect({ grade4: g4.length, grade5: g5.length }).toEqual(PINS.totals);
    expect(count(g4)).toEqual(PINS.grade4);
    expect(count(g5)).toEqual(PINS.grade5);
  });
});

// Grade 4 is counted with Grade 4 open (LIVING_GRADES=5,4); it stays off by default.
// Grade 5: G5A_MEASUREMENT_019 (days between, both counted) and EXT_G5_FP_2020_017 (three bells);
// the other Grade 5 time questions are shapes the board does not read (time zones, a clock read
// backwards, "runs 75 hours" to a day and a time, buses before a time, a candle, strikes of a
// clock, medicine doses) or clock-hand angles.
const PINS = {
  totals: { grade4: 88, grade5: 2 },
  grade4: {
    weekdayAfter: 14, sameDateLater: 12, yearOnWeekday: 4, fastSlow: 8, dateAfter: 6, twentyFour: 6, convert: 6,
    daysFromToday: 1, duration: 8, arrival: 8, daysBetween: 3, weekdayCount: 5, together: 5, fiveTimes: 2,
  } as Record<string, number>,
  grade5: { together: 1, daysBetween: 1 } as Record<string, number>,
};

describe('what it refuses, and why', () => {
  const bank = [...censusQuestions(4, { grades: [4, 5] }), ...censusQuestions(5, { grades: [4, 5] })];
  const q = (id: string) => {
    const x = bank.find((b) => b.id === id);
    if (!x || !x.beats) throw new Error(`${id} missing`);
    return x;
  };
  const why = (id: string, node = 'gr5_measurement') => whyNotTime(id, q(id).beats!, q(id).keyed, node);

  it('clock-hand angles keep their own lesson (owner decision)', () => {
    expect(why('EXT_G4_FP_2020_033')).toMatch(/clock-hand angle/);
    expect(why('EXT_G4_FP_2023_034')).toMatch(/clock-hand angle/);
  });
  it('an answer that is one of several right days is not the scene\'s answer', () => {
    expect(why('EXT_G4_FP_2025_027')).toMatch(/not the keyed/);
  });
  it('time zones, a clock read backwards, and day-and-time answers are not read', () => {
    for (const id of ['G5A_MEASUREMENT_006', 'G5A_MEASUREMENT_007', 'G5A_MEASUREMENT_017']) expect(why(id), id).toMatch(/no time shape/);
  });
  it('in HCF and LCM only "together again" is taught, and only while the steps stay short', () => {
    expect(why('EXT_G5_FP_2017_027', 'gr5_hcflcm')).toMatch(/builder refused/);
  });
});
