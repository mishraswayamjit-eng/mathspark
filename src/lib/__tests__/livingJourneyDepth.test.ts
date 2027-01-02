/**
 * The journey board's Grade 5 depth families (Jan 2027): km/hr into m/s followed for one hour, a trip
 * from clock to clock, the way back at a changed speed, a train crossing a platform (and the length
 * asked back), two movers from "N km apart", the chase in the G5B wording, and the same speed as a
 * sample for another time. Each is read, built and checked here from the story lines the lessons
 * write; a broken value must be caught.
 */
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import { readFileSync } from 'fs';
import path from 'path';
import type { TeachBeat } from '@/lib/teach/types';
import { journeyFromLesson } from '@/lib/living/journey/fromLesson';
import { journeyProblems } from '@/lib/living/journey/checks';
import { parseTrip } from '@/lib/living/journey/story';
import { parseConverted } from '@/lib/living/journey/convert';
import { buildPair, parsePair, withThe } from '@/lib/living/journey/pair';
import { buildJourney } from '@/lib/living/journey/build';
import { framesOf } from '@/lib/living/journey/board';
import type { JourneyScene } from '@/lib/living/journey/types';
import * as R from '@/lib/living/build/rational';

function broken(scene: JourneyScene, mutate: (s: JourneyScene) => void): string[] {
  const copy = JSON.parse(JSON.stringify(scene)) as JourneyScene;
  mutate(copy);
  return journeyProblems(copy);
}

function written(scene: JourneyScene, at: string): string | undefined {
  let text: string | undefined;
  for (const f of framesOf(scene)) for (const w of f.write ?? []) if (w.at === at && w.value) text = w.text;
  return text;
}

describe('km/hr into m/s: follow it for one hour', () => {
  const trip = parseConverted(['90 km/hr = ? m/s'], []);
  const scene = trip ? buildJourney({ id: 't1', trip, target: { kind: 'leg-speed', leg: 0 }, givens: [90], minutes: false }) : null;

  it('follows the speed for 3600 seconds and shares the metres out', () => {
    expect(trip?.pure).toBe(true);
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(journeyProblems(scene)).toEqual([]);
    expect(scene.answer).toEqual({ at: 'speed:L1', value: R.q(25) });
    expect(scene.legs[0].time).toEqual(R.q(3600));
    expect(framesOf(scene).map((f) => f.ledger).filter(Boolean)).toEqual(['60 × 60 = 3600', '90 × 1000 = 90000', '90000 ÷ 3600 = 25', expect.any(String)]);
  });

  it('catches an hour that is not an hour, or a speed that is not the story\'s', () => {
    if (!scene) throw new Error('no scene');
    expect(broken(scene, (s) => { s.legs[0].time = R.q(1800); s.legs[0].dist = R.q(45000); }).length).toBeGreaterThan(0);
    expect(broken(scene, (s) => { if (s.convert) s.convert.from = R.q(91); }).length).toBeGreaterThan(0);
  });
});

describe('a trip from clock to clock', () => {
  it('reads a km/hr speed with the journey time the lesson wrote', () => {
    const trip = parseConverted(['Leaves 10:05 am, arrives 2:35 pm', 'Speed 54 km/hr. Distance = ? km'], ['Journey time = 4 hours 30 minutes', '1 hour = 60 minutes', '4 hours 30 minutes = 4.5 hours']);
    expect(trip).not.toBeNull();
    if (!trip) return;
    expect(trip.conv).toBeUndefined();
    expect(trip.legs[0].time).toEqual(R.q(9, 2));
    const scene = buildJourney({ id: 't2', trip, target: { kind: 'leg-dist', leg: 0 }, givens: [10, 5, 2, 35, 54, 4, 30, 1, 60, 4.5], minutes: false });
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(journeyProblems(scene)).toEqual([]);
    expect(scene.answer.value).toEqual(R.q(243));
    expect(broken(scene, (s) => { s.legs[0].dist = R.q(240); }).length).toBeGreaterThan(0);
  });
});

describe('the way back at a changed speed', () => {
  const trip = parseTrip(['180 km in 2 hours', 'Back: 18 km/hr slower. Time back = ?']);
  const scene = trip ? buildJourney({ id: 't3', trip, target: { kind: 'leg-time', leg: 1 }, givens: [180, 2, 18], minutes: false }) : null;

  it('finds the first speed, changes it, then times the same road back', () => {
    // The first leg's speed is left to the scene (180 ÷ 2); the way back's is that changed by 18.
    expect(trip?.legs.map((l) => l.speed && R.toNumber(l.speed))).toEqual([null, 72]);
    expect(trip?.legs[1].speedDelta).toEqual(R.q(-18));
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(journeyProblems(scene)).toEqual([]);
    expect(scene.answer.value).toEqual(R.q(5, 2));
    expect(framesOf(scene).some((f) => f.ledger === '90 − 18 = 72')).toBe(true);
  });

  it('catches a way back that is not the same road or not the changed speed', () => {
    if (!scene) throw new Error('no scene');
    expect(broken(scene, (s) => { s.legs[1].speed = R.q(80); s.legs[1].time = R.q(9, 4); }).length).toBeGreaterThan(0);
    expect(broken(scene, (s) => { s.legs[1].dist = R.q(170); s.legs[1].time = R.q(170, 72); }).length).toBeGreaterThan(0);
  });

  it('refuses a change with no leg before it', () => {
    expect(parseTrip(['Back: 18 km/hr slower. Time back = ?'])).toBeNull();
  });
});

describe('a train crossing a platform, bridge or tunnel', () => {
  it('moves its own length plus the other', () => {
    const trip = parseConverted(['Train 280 m long, speed 72 km/hr', 'Crosses a 260 m bridge in ? seconds'], []);
    expect(trip?.cross).toEqual({ length: R.q(280), other: R.q(260), what: 'bridge' });
    if (!trip) return;
    const scene = buildJourney({ id: 't4', trip, target: { kind: 'leg-time', leg: 0 }, givens: [280, 72, 260], minutes: false });
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(journeyProblems(scene)).toEqual([]);
    expect(scene.answer.value).toEqual(R.q(27));
    expect(framesOf(scene).some((f) => f.ledger === '280 + 260 = 540')).toBe(true);
    expect(broken(scene, (s) => { if (s.cross) s.cross.other = R.q(250); }).length).toBeGreaterThan(0);
    expect(broken(scene, (s) => { s.train = { length: R.q(280), past: 'pole' }; }).length).toBeGreaterThan(0);
  });

  it('with the other length asked, rings the whole distance moved and no more', () => {
    const trip = parseConverted(['Train 400 m long, speed 72 km/hr', 'Crosses the tunnel in 34 seconds. Length = ?'], []);
    expect(trip?.cross).toEqual({ length: R.q(400), other: R.q(280), what: 'tunnel', find: 'other' });
    if (!trip) return;
    const scene = buildJourney({ id: 't5', trip, target: { kind: 'leg-dist', leg: 0 }, givens: [400, 72, 34], minutes: false });
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(journeyProblems(scene)).toEqual([]);
    expect(scene.answer).toEqual({ at: 'dist:L1', value: R.q(680) });
    expect(broken(scene, (s) => { s.answer = { at: 'speed:L1', value: R.q(20) }; }).length).toBeGreaterThan(0);
  });

  it('refuses a train shorter than nothing', () => {
    expect(parseConverted(['Train 400 m long, speed 72 km/hr', 'Crosses the tunnel in 10 seconds. Length = ?'], [])).toBeNull();
  });
});

describe('two movers from "N km apart"', () => {
  it('reads the towns apart and meets where the closing speed says', () => {
    const opening = 'A car and a bus start at the same time from towns 425 kilometres apart and drive towards each other, at 60 and 40 kilometres per hour.';
    const trip = parsePair(['425 km apart: car 60 km/hr, bus 40 km/hr, towards each other'], opening);
    expect(trip).not.toBeNull();
    if (!trip) return;
    const scene = buildPair('t6', trip, { kind: 'dist', mover: 'A' }, [425, 60, 40]);
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(journeyProblems(scene)).toEqual([]);
    expect(scene.answer.value).toEqual(R.q(255));
    expect(broken(scene, (s) => { if (s.pair) s.pair.road = R.q(430); }).length).toBeGreaterThan(0);
  });

  it('says a vehicle with "the"', () => {
    expect(withThe('Car starts first, then Bus.', ['Car', 'Bus'])).toBe('The car starts first, then the bus.');
  });
});

describe('the chase, as the G5B lessons write it', () => {
  it('reads the truck\'s start and the follower', () => {
    const opening = 'A truck at 48 kilometres per hour has a start of 3 hours. Harsh follows the same way at 72 kilometres per hour.';
    const trip = parsePair(['Truck 48 km/hr.', 'Harsh starts 3 hours later at 72 km/hr.'], opening);
    expect(trip?.kind).toBe('chase');
    if (!trip) return;
    const scene = buildPair('t7', trip, { kind: 'meet-time' }, [48, 3, 72]);
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(journeyProblems(scene)).toEqual([]);
    // 3 hours' start at 48 km/hr is 144 km; closing 24 km/hr: 6 hours.
    expect(scene.answer.value).toEqual(R.q(6));
  });
});

describe('the same speed as a sample, for another time', () => {
  it('finds the speed from the sample, then the distance for the asked time', () => {
    const trip = parseTrip(['32 m in 4 minutes', 'Distance in 25 minutes = ?']);
    expect(trip?.sample).toEqual({ dist: R.q(32), time: R.q(4) });
    expect(trip?.legs[0].speedGiven).toBe(false);
    if (!trip) return;
    const scene = buildJourney({ id: 't8', trip, target: { kind: 'leg-dist', leg: 0 }, givens: [32, 4, 25], minutes: false });
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(journeyProblems(scene)).toEqual([]);
    expect(scene.answer.value).toEqual(R.q(200));
    expect(written(scene, 'speed:L1')).toBe('8 m/min');
    // A speed that is not the sample's, or a sample the lesson never gave.
    expect(broken(scene, (s) => { if (s.sample) s.sample.dist = R.q(36); }).length).toBeGreaterThan(0);
    expect(broken(scene, (s) => { s.givens = [25]; }).length).toBeGreaterThan(0);
  });

  it('changes an asked hour into minutes on the ladder', () => {
    const trip = parseTrip(['540 m in 6 minutes', 'Distance in 1 hour = ? km']);
    expect(trip?.sample).toEqual({ dist: R.q(540), time: R.q(6), hours: R.q(1) });
    if (!trip) return;
    const scene = buildJourney({ id: 't9', trip, target: { kind: 'leg-dist', leg: 0 }, givens: [540, 6, 1], minutes: false });
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(journeyProblems(scene)).toEqual([]);
    expect(framesOf(scene).map((f) => f.ledger).filter(Boolean).slice(0, 3)).toEqual(['540 ÷ 6 = 90', '1 × 60 = 60', '90 × 60 = 5400']);
    expect(broken(scene, (s) => { if (s.sample) s.sample.hours = R.q(2); }).length).toBeGreaterThan(0);
  });

  it('reads any other trip with a time in its question as before', () => {
    const trip = parseTrip(['60 km/hr for 3 h', 'Distance in 3 hours = ?']);
    expect(trip?.sample).toBeUndefined();
    expect(trip?.legs[0].dist).toEqual(R.q(180));
  });

  it('hands a km answer back to the lesson from the hour\'s metres', () => {
    const id = 'EXT_G5_FP_2019_006';
    const bank = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', 'gr5_speed.json'), 'utf8')) as Array<{ id: string; options: Array<{ id: string; text: string }>; correctAnswer: string }>;
    const q = bank.find((x) => x.id === id);
    const lesson = (scripts as unknown as Record<string, { beats: TeachBeat[] }>)[id];
    if (!q || !lesson) throw new Error(`${id} has no lesson`);
    const keyed = q.options.find((o) => o.id === q.correctAnswer)?.text ?? '';
    const living = journeyFromLesson(id, lesson.beats, keyed);
    expect(living).not.toBeNull();
    if (!living) return;
    expect(living.scene.sample).toBeDefined();
    expect(living.scene.answer).toEqual({ at: 'dist:L1', value: R.q(3000) });
    // The lesson's own ending changes the metres into the keyed kilometres.
    expect(living.after.length).toBeGreaterThan(0);
  });
});
