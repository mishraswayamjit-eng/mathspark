import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { JOURNEY_NODES, journeyFromLesson, whyNotJourney } from '@/lib/living/journey/fromLesson';
import { journeyProblems } from '@/lib/living/journey/checks';
import { evalExpr, ledgerValue, num, timeText, totalTimeText } from '@/lib/living/journey/arith';
import { parseTrip } from '@/lib/living/journey/story';
import { buildJourney } from '@/lib/living/journey/build';
import { TRACK_W, TRACK_X, framesOf, journeyBoardAt, journeyLayout, tokenX, clockX } from '@/lib/living/journey/board';
import type { JourneyScene } from '@/lib/living/journey/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { cursorsOf } from '@/lib/living/scene';
import * as R from '@/lib/living/build/rational';

interface BankQuestion {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

function bank(file: string): BankQuestion[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', file), 'utf8')) as BankQuestion[];
}

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

function opsOf(beats: TeachBeat[]) {
  return beats.flatMap((b) => b.board ?? []);
}

const HOURS = { dist: 'km', time: 'h', speed: 'km/hr' } as const;

describe('journey arithmetic', () => {
  it('reads tight fractions as one number and brackets first', () => {
    expect(evalExpr('6 × 1/3')).toEqual(R.q(2));
    expect(evalExpr('6 ÷ (4/5)')).toEqual(R.q(15, 2));
    expect(evalExpr('270 − 90 − 120')).toEqual(R.q(60));
    expect(evalExpr('60 × 1.5 + 80 × 1.5 + 60 × 1')).toEqual(R.q(270));
    expect(evalExpr('(60 + 30) ÷ 2')).toEqual(R.q(45));
    expect(evalExpr('6 ÷ 4/5')).toEqual(R.q(15, 2));
    expect(evalExpr('3 +')).toBeNull();
    expect(ledgerValue('9 ÷ 24 = 3/8')).toEqual(R.q(3, 8));
    expect(ledgerValue('9 ÷ 24 = 0.4')).toBeNull();
  });

  it('writes times the board way', () => {
    expect(timeText(R.q(3, 2), HOURS)).toBe('1.5 h');
    expect(timeText(R.q(1, 3), HOURS)).toBe('20 min');
    expect(timeText(R.q(3, 8), HOURS)).toBe('22.5 min');
    expect(timeText(R.q(2), HOURS)).toBe('2 h');
    expect(totalTimeText(R.q(13, 2), HOURS)).toBe('6 h 30 min');
    expect(totalTimeText(R.q(7, 4), HOURS)).toBe('1 h 45 min');
    expect(num(R.q(2, 3))).toBe('2/3');
    expect(num(R.q(1, 7))).toBe('1/7');
    expect(num(R.q(1, 13))).toBeNull();
  });
});

describe('reading a trip', () => {
  it('reads legs, a stop and the rest of the way', () => {
    const trip = parseTrip(['270 km in all, leaving at 7:00 AM', '90 km at 60 km/hr → 30-minute break →', '120 km at 80 km/hr → the rest at 60 km/hr']);
    expect(trip).not.toBeNull();
    if (!trip) return;
    expect(trip.legs.map((l) => l.kind)).toEqual(['move', 'stop', 'move', 'move']);
    expect(trip.legs.map((l) => R.toNumber(l.time as R.Q))).toEqual([1.5, 0.5, 1.5, 1]);
    expect(R.toNumber(trip.legs[3].dist as R.Q)).toBe(60);
  });

  it('reads halves, there-and-back and minutes', () => {
    const halves = parseTrip(['18 km to the station', 'first half at 36 km/hr, second half at 24 km/hr']);
    expect(halves?.legs.map((l) => R.toNumber(l.dist as R.Q))).toEqual([9, 9]);
    const back = parseTrip(['Out: 6 km/hr for 20 minutes', 'Back, same route: 4 km/hr']);
    expect(back?.legs.map((l) => R.toNumber(l.dist as R.Q))).toEqual([2, 2]);
    expect(back?.legs.map((l) => R.toNumber(l.time as R.Q))).toEqual([1 / 3, 0.5]);
  });

  it('reads a stop the question leaves out, and the same route back', () => {
    const trip = parseTrip(['Upstream: 6 km/hr for 2 hours', '1 hour of prayers (not counted)', 'Downstream, same route: 12 km/hr']);
    expect(trip?.legs.map((l) => l.kind)).toEqual(['move', 'stop', 'move']);
    expect(trip?.legs[1].excluded).toBe(true);
    expect(trip?.legs.map((l) => R.toNumber(l.dist as R.Q))).toEqual([12, 0, 12]);
  });

  it('refuses stories it cannot read truthfully', () => {
    // parseTrip alone refuses these: two movers, a clock-to-clock span, a perimeter, a unit change (the pair and unit
    // readers take some of them up; see the second round tests).
    expect(parseTrip(['Deepa: 10 km/hr.  Arjun: 15 km/hr'])).toBeNull();
    expect(parseTrip(['7:30 to 12:30: 60 km/hr for 2 hr, stop 30 min, 90 km/hr'])).toBeNull();
    expect(parseTrip(['Park 400 m by 200 m, speed 3 km/hr, time in minutes?'])).toBeNull();
    expect(parseTrip(['432 km at 24 m/s', 'Time = ?'])).toBeNull();
    // The parts must add up to the whole trip.
    expect(parseTrip(['300 km in all', '90 km at 60 km/hr', '120 km at 80 km/hr'])).toBeNull();
  });
});

describe('journey truth rules', () => {
  const trip = parseTrip(['270 km in all', '90 km at 60 km/hr → 30-minute break →', '120 km at 80 km/hr → the rest at 60 km/hr']);
  const scene = trip ? buildJourney({ id: 't', trip, target: { kind: 'total-time' }, givens: [270, 90, 60, 30, 120, 80], minutes: false }) : null;

  it('builds a sound scene whose token keeps time', () => {
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(journeyProblems(scene)).toEqual([]);
    expect(scene.answer.value).toEqual(R.q(9, 2));
    const layout = journeyLayout(scene);
    // The token after each leg stands where the distance so far says; the clock where the time so far says.
    let d = 0;
    let t = 0;
    scene.legs.forEach((l, i) => {
      d += R.toNumber(l.dist);
      t += R.toNumber(l.time);
      expect(Math.abs(tokenX(layout, scene, i + 1) - (TRACK_X + (d / 270) * TRACK_W))).toBeLessThanOrEqual(1);
      expect(Math.abs(clockX(layout, scene, i + 1) - (TRACK_X + (t / 4.5) * TRACK_W))).toBeLessThanOrEqual(1);
    });
    const end = journeyBoardAt(scene, { line: 1, frame: 0 });
    expect(end.text.get('total:time')).toBe('4 h 30 min');
    expect(end.tick).toBe(end.ledger.length - 1);
  });

  it('catches a scene that is not true', () => {
    if (!scene) throw new Error('no scene');
    const bad = (mutate: (s: JourneyScene) => void): string[] => {
      const copy = JSON.parse(JSON.stringify(scene)) as JourneyScene;
      mutate(copy);
      return journeyProblems(copy);
    };
    // A leg whose speed × time is not its distance.
    expect(bad((s) => { s.legs[0].time = R.q(2); }).length).toBeGreaterThan(0);
    // A time label with the wrong value.
    expect(bad((s) => {
      const f = framesOf(s).find((x) => x.write?.some((w) => w.at === 'time:L1' && w.value));
      if (f?.write) f.write = f.write.map((w) => (w.at === 'time:L1' ? { ...w, value: R.q(2), text: '2 h' } : w));
    }).length).toBeGreaterThan(0);
    // A ladder line that is not true.
    expect(bad((s) => { const f = framesOf(s).find((x) => x.ledger); if (f) f.ledger = '90 ÷ 60 = 2'; }).length).toBeGreaterThan(0);
    // Driving a leg before its time is known.
    expect(bad((s) => { const f = framesOf(s)[0]; f.drive = ['L1']; }).length).toBeGreaterThan(0);
    // Driving out of order.
    expect(bad((s) => { const f = framesOf(s).find((x) => x.drive?.[0] === 'L3'); if (f) f.drive = ['L4']; }).length).toBeGreaterThan(0);
    // The ring on a value that is not the answer.
    expect(bad((s) => { s.answer = { ...s.answer, value: R.q(5) }; }).length).toBeGreaterThan(0);
    // Saying a number the child has not seen, or a word we never say.
    expect(bad((s) => { s.lines[0].frames[0].say = 'The trip is 777 km.'; }).length).toBeGreaterThan(0);
    expect(bad((s) => { s.lines[0].frames[0].say = 'That is wrong.'; }).length).toBeGreaterThan(0);
    // A given the lesson never gave.
    expect(bad((s) => { s.givens = [60, 80]; }).length).toBeGreaterThan(0);
    // A stop that covers distance.
    expect(bad((s) => { s.legs[1].dist = R.q(10); }).length).toBeGreaterThan(0);
    // No check at the end.
    expect(bad((s) => { s.lines = [s.lines[0]]; }).length).toBeGreaterThan(0);
  });
});

// Coverage on 28 Dec 2026: 50 of 73 (was 37 on 27 Dec). Multi-leg 28 (4 of them with a stop the question leaves out),
// one leg 13, two movers 2, unit changes 7 (3 trains, 2 plain km/hr to m/s), 3 hand back to the lesson for a clock time.
// Refused by design: two separate trips compared, "who is first", a round track, "the same total time", "half the
// time", an unknown distance, answers the lesson never writes down, perimeters, "None of these".
// A drop below these floors means a reader or a builder broke.
const FLOOR = { total: 50, multi: 28, single: 13, pair: 2, convert: 7, train: 3, excluded: 4, handBack: 3 };

function served(id: string): JourneyScene {
  const q = bank('grade5/gr5_speed.json').find((x) => x.id === id);
  const lesson = LESSONS[id];
  const living = q && lesson ? journeyFromLesson(id, lesson.beats, correctText(q)) : null;
  if (!living) throw new Error(`${id} is not served`);
  return living.scene;
}

function broken(scene: JourneyScene, mutate: (s: JourneyScene) => void): string[] {
  const copy = JSON.parse(JSON.stringify(scene)) as JourneyScene;
  mutate(copy);
  return journeyProblems(copy);
}

describe('second round truth rules', () => {
  it('two movers: closing speed, shared clock and meeting point must all be true', () => {
    for (const id of ['AIGEN_grade5_f181bd86-5d01-4cda-bc40-12e4894d07ee', 'AIGEN_grade5_9fab80d7-4e4f-464f-bccd-3901d2bbe536']) {
      const scene = served(id);
      expect(scene.pair).toBeDefined();
      expect(journeyProblems(scene)).toEqual([]);
      // A mover whose speed is not the story's: distances no longer add (or differ) to the gap.
      expect(broken(scene, (s) => { if (s.pair) s.pair.phases[s.pair.phases.length - 1].speed.A = R.q(7); }).length, `${id} speed`).toBeGreaterThan(0);
      // A shared clock that runs too long.
      expect(broken(scene, (s) => { if (s.pair) s.pair.phases[s.pair.phases.length - 1].time = R.q(1000); }).length, `${id} clock`).toBeGreaterThan(0);
      // A closing speed written wrong.
      expect(broken(scene, (s) => {
        const f = framesOf(s).find((x) => x.write?.some((w) => w.at === 'close'));
        if (f?.write) f.write = f.write.map((w) => (w.at === 'close' ? { ...w, value: R.q(99), text: '99 m each second' } : w));
      }).length, `${id} closing`).toBeGreaterThan(0);
      // A road that is not the story's gap.
      expect(broken(scene, (s) => { if (s.pair) s.pair.road = R.add(s.pair.road, R.q(5)); }).length, `${id} road`).toBeGreaterThan(0);
    }
  });

  it('a stop the question leaves out stays out of the total and the clock strip', () => {
    for (const id of ['AIGEN_grade5_760c2d33-3b78-477f-901a-99386bad9471', 'AIGEN_grade5_a954701c-ebae-486b-be8d-2cf78ac8a526']) {
      const scene = served(id);
      const stop = scene.legs.findIndex((l) => l.excluded);
      expect(stop).toBeGreaterThanOrEqual(0);
      expect(journeyProblems(scene)).toEqual([]);
      expect(scene.answer.at).toBe('avg');
      // Counting the stop after all makes the written total and average untrue.
      expect(broken(scene, (s) => { s.legs[stop].excluded = false; }).length).toBeGreaterThan(0);
      // Leaving out a moving leg is never allowed.
      expect(broken(scene, (s) => { const m = s.legs.findIndex((l) => l.kind === 'move'); s.legs[m].excluded = true; }).length).toBeGreaterThan(0);
    }
  });

  it('unit changes are exact, and a train covers its own length', () => {
    const pure = served('EXT_G5_FP_2017_029');
    expect(pure.convert?.pure).toBe(true);
    expect(journeyProblems(pure)).toEqual([]);
    expect(broken(pure, (s) => { if (s.convert) s.convert.from = R.add(s.convert.from, R.q(1)); }).length).toBeGreaterThan(0);
    expect(broken(pure, (s) => {
      const f = framesOf(s).find((x) => x.write?.some((w) => w.at === 'conv:mid' && w.value));
      if (f?.write) f.write = f.write.map((w) => (w.at === 'conv:mid' && w.value ? { ...w, value: R.mul(w.value, R.q(10)) } : w));
    }).length).toBeGreaterThan(0);
    const train = served('EXT_G5_FP_2018_036');
    expect(train.train).toBeDefined();
    expect(journeyProblems(train)).toEqual([]);
    expect(broken(train, (s) => { if (s.train) s.train.length = R.add(s.train.length, R.q(10)); }).length).toBeGreaterThan(0);
  });
});

describe('Grade 5 speed: every question with a lesson', () => {
  const counts = { lessons: 0, total: 0, multi: 0, single: 0, pair: 0, convert: 0, train: 0, excluded: 0, handBack: 0 };
  const misses: string[] = [];
  for (const node of Array.from(JOURNEY_NODES)) {
    for (const q of bank(`grade5/${node}.json`)) {
      const lesson = LESSONS[q.id];
      if (!lesson) continue;
      counts.lessons++;
      const keyed = correctText(q);
      const living = journeyFromLesson(q.id, lesson.beats, keyed);
      if (!living) {
        if (process.env.JOURNEY_DEBUG) misses.push(`${q.id}: ${whyNotJourney(q.id, lesson.beats, keyed)}`);
        continue;
      }
      counts.total++;
      const sc = living.scene;
      if (sc.pair) counts.pair++;
      else if (sc.convert) counts.convert++;
      else if (sc.legs.length > 1) counts.multi++;
      else counts.single++;
      if (sc.train) counts.train++;
      if (sc.legs.some((l) => l.excluded)) counts.excluded++;
      if (living.after.length > 0) counts.handBack++;
      it(`${q.id}: ${living.scene.title}`, () => {
        expect(journeyProblems(living.scene)).toEqual([]);
        expect(living.intro).toEqual(lesson.beats.slice(0, living.intro.length));
        if (living.after.length === 0) {
          // The scene rings the keyed answer, in the keyed answer's own unit.
          const ring = framesOf(living.scene).find((f) => f.ring);
          const text = ring?.write?.find((w) => w.at === ring.ring)?.text ?? '';
          const v = living.scene.answer.value;
          expect(text.length).toBeGreaterThan(0);
          const keyedNums = keyed.match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
          const units = living.scene.units;
          const minutes = R.toNumber(R.mul(v, R.q(60)));
          const ok = (keyedNums.length === 1 && Math.abs(keyedNums[0] - R.toNumber(v)) < 1e-9)
            || (units.time === 'h' && /min/.test(keyed) && !/hour|hr/.test(keyed) && keyedNums.length === 1 && Math.abs(keyedNums[0] - minutes) < 1e-9)
            || (units.time === 'h' && keyedNums.length === 2 && keyedNums[0] * 60 + keyedNums[1] === minutes);
          expect(ok, `${keyed} vs ${text}`).toBe(true);
        } else {
          // The lesson's own ending takes over, with its whole board under it.
          expect(living.after).toEqual(lesson.beats.slice(lesson.beats.length - living.after.length));
          const plan = livingPlan(living);
          expect(opsOf(plan.beats)).toEqual(opsOf([...living.intro, ...lesson.beats.slice(living.intro.length, lesson.beats.length - living.after.length), ...living.after]));
        }
        const plan = livingPlan(living);
        expect(plan.parts.filter((p) => p === 'scene').length).toBe(cursorsOf(living.scene).length);
        for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
        expect(framesOf(living.scene).filter((f) => f.ask).length).toBeLessThanOrEqual(2);
      });
    }
  }

  it('covers what it truthfully can', () => {
    console.log(`journey board coverage: ${counts.total} of ${counts.lessons} (multi-leg ${counts.multi}, of which ${counts.excluded} leave a stop out; one leg ${counts.single}; two movers ${counts.pair}; unit changes ${counts.convert}, of which ${counts.train} trains; hand-back ${counts.handBack})`);
    if (process.env.JOURNEY_DEBUG) console.log(misses.join('\n'));
    expect(counts.total).toBeGreaterThanOrEqual(FLOOR.total);
    expect(counts.multi).toBeGreaterThanOrEqual(FLOOR.multi);
    expect(counts.single).toBeGreaterThanOrEqual(FLOOR.single);
    expect(counts.pair).toBeGreaterThanOrEqual(FLOOR.pair);
    expect(counts.convert).toBeGreaterThanOrEqual(FLOOR.convert);
    expect(counts.train).toBeGreaterThanOrEqual(FLOOR.train);
    expect(counts.excluded).toBeGreaterThanOrEqual(FLOOR.excluded);
    expect(counts.handBack).toBeGreaterThanOrEqual(FLOOR.handBack);
  });
});
