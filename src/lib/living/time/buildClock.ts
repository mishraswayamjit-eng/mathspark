/**
 * The time board's clock scenes (`kind: 'clock'`): the analogue clock with its digital read-out
 * and the time line under it, or the turning hand for changing units.
 *
 * Every scene is worked out here in whole minutes from the problem (`TimeSpec`), in a fixed
 * teacher's order, one spoken phrase per move, and ends on the answer card, then a check by a
 * second route. A builder returns null for anything it cannot draw truthfully (the adapter then
 * leaves the ordinary lesson in place).
 *
 * Nothing here grades, scores or saves, and nothing calls a model. Client-safe.
 */

import {
  DAY, durationText, format12, formatTime, hopLabel, isAfternoon, mod, timeSaid, unitName,
  UNIT_NEXT, type ClockFormat,
} from './clock';
import { makeAsk, tidyWords, plural } from './kit';
import { lcm, solve } from './solve';
import type { TimeFrame, TimeScene, TimeSpec, TimeStage } from './types';

const said = timeSaid;

function scene(id: string, spec: TimeSpec, title: string, answerText: string, solveFrames: TimeFrame[], checkFrames: TimeFrame[]): TimeScene | null {
  const answer = solve(spec);
  if (!answer) return null;
  const lines: TimeStage[] = tidyWords([{ kind: 'solve', frames: solveFrames }, { kind: 'check', frames: checkFrames }]);
  return { board: 'time', id: `time-${id}`, title, kind: 'clock', spec, answer, answerText, lines };
}

/** What crossing noon or midnight between two running times sounds like, or ''. */
function crossing(from: number, to: number, format: ClockFormat): string {
  if (format === '24') return Math.floor(from / DAY) !== Math.floor(to / DAY) ? ' Past midnight, so we are into the next day.' : '';
  const startDay = Math.floor(from / DAY);
  const endDay = Math.floor(to / DAY);
  if (endDay !== startDay) return ' Past midnight, so it is a.m. now, and the next day.';
  if (!isAfternoon(from) && isAfternoon(to)) return ' Past noon, so it is p.m. now.';
  return '';
}

/**
 * Hops that carry a running time forward by `add` minutes: whole hours first, then the minutes,
 * filling up to the next o'clock on the way when the minutes go past it.
 */
function forwardHops(start: number, add: number, format: ClockFormat): Array<{ from: number; to: number; label: string; tick: string; kind: 'hours' | 'fill' | 'rest' }> {
  const out: Array<{ from: number; to: number; label: string; tick: string; kind: 'hours' | 'fill' | 'rest' }> = [];
  const H = Math.floor(add / 60);
  const M = add % 60;
  let cur = start;
  if (H > 0) {
    out.push({ from: cur, to: cur + H * 60, label: hopLabel(H * 60), tick: formatTime(cur + H * 60, format), kind: 'hours' });
    cur += H * 60;
  }
  if (M > 0) {
    const mm = cur % 60;
    if (mm > 0 && mm + M > 60) {
      const fill = 60 - mm;
      out.push({ from: cur, to: cur + fill, label: hopLabel(fill), tick: formatTime(cur + fill, format), kind: 'fill' });
      cur += fill;
      out.push({ from: cur, to: cur + M - fill, label: hopLabel(M - fill), tick: formatTime(cur + M - fill, format), kind: 'rest' });
      cur += M - fill;
    } else {
      out.push({ from: cur, to: cur + M, label: hopLabel(M), tick: formatTime(cur + M, format), kind: 'rest' });
    }
  }
  return out;
}

/** Arrival: a start time and a journey; the clock hands sweep on, hours first, then minutes. */
export function buildArrival(id: string, spec: Extract<TimeSpec, { shape: 'arrival' }>): TimeScene | null {
  const { start, startFormat: fmt, add, keyFormat } = spec;
  const H = Math.floor(add / 60);
  const M = add % 60;
  if (H < 1 || H > 23 || add >= DAY) return null;
  const end = start + add;
  const frames: TimeFrame[] = [
    { say: `We start at ${said(start, fmt)}.`, dial: { id: 'main', at: start, format: fmt }, start: { at: start, tick: formatTime(start, fmt) } },
    {
      say: M === 0 ? `The journey is ${durationText(add)}: whole hours only.` : `The journey is ${durationText(add)}. We add the hours first, then the minutes.`,
      note: M === 0 ? hopLabel(H * 60) : `${hopLabel(H * 60)}, then ${hopLabel(M)}`,
    },
  ];
  const hops = forwardHops(start, add, fmt);
  for (const h of hops) {
    const f: TimeFrame = { say: '', dial: { id: 'main', at: h.to, format: fmt }, hop: { from: h.from, to: h.to, label: h.label, tick: h.tick } };
    if (h.kind === 'hours') {
      f.say = `${plural(H, 'hour', 'hours')} on: the hour hand moves ${plural(H, 'number', 'numbers')} round, to ${said(h.to, fmt)}.${crossing(h.from, h.to, fmt)}`;
      const cross = crossing(h.from, h.to, fmt);
      if (fmt === '12' && cross) {
        const pm = isAfternoon(h.to);
        f.ask = makeAsk(id, 'ampm', `${plural(H, 'hour', 'hours')} after ${said(h.from, fmt)}: is it a.m. or p.m.?`, pm ? 'p.m.' : 'a.m.', [pm ? 'a.m.' : 'p.m.'],
          pm ? 'We went past 12 noon, so it is p.m. now.' : 'We went past midnight, so it is a.m. now, early the next morning.');
      }
    } else if (h.kind === 'fill') {
      const fill = h.to - h.from;
      f.say = `Now the ${M} minutes. First, ${fill} minutes take us up to ${said(h.to, fmt)}.${crossing(h.from, h.to, fmt)}`;
      f.ledger = `${M} − ${fill} = ${M - fill}`;
      if (!frames.some((x) => x.ask)) {
        const mm = h.from % 60;
        f.ask = makeAsk(id, 'fill', `How many minutes take ${said(h.from, fmt)} up to the next o'clock?`, `${fill}`, [`${mm}`, `${fill + 10}`, `${Math.max(5, fill - 10)}`],
          `The minute hand has ${fill} minutes to go to reach the 12: 60 − ${mm} is ${fill}.`);
      }
    } else {
      const part = h.to - h.from;
      f.say = hops.some((x) => x.kind === 'fill')
        ? `${part} more minutes: ${said(h.to, fmt)}.${crossing(h.from, h.to, fmt)}`
        : `Now the ${M} minutes: ${said(h.from, fmt)} and ${part} minutes is ${said(h.to, fmt)}.${crossing(h.from, h.to, fmt)}`;
    }
    frames.push(f);
  }
  let answerText = formatTime(end, keyFormat);
  if (keyFormat !== fmt) {
    if (fmt === '24' && keyFormat === '12') {
      const h24 = Math.floor(mod(end, DAY) / 60);
      frames.push({
        say: h24 > 12 ? `On the 12-hour clock: ${h24} − 12 is ${h24 - 12}, so ${formatTime(end, '24')} is ${said(end, '12')}.` : `On the 12-hour clock, ${formatTime(end, '24')} is ${said(end, '12')}.`,
        readout: { id: 'main', format: '12' },
        ...(h24 > 12 ? { ledger: `${h24} − 12 = ${h24 - 12}` } : {}),
      });
    } else {
      const h12 = Math.floor(mod(end, DAY) / 60);
      frames.push({
        say: `On the 24-hour clock, ${said(end, '12')} is ${formatTime(end, '24')}.`,
        readout: { id: 'main', format: '24' },
        ...(h12 > 12 ? { ledger: `${h12 - 12} + 12 = ${h12}` } : {}),
      });
    }
    answerText = formatTime(end, keyFormat);
  }
  frames.push({ say: `So we arrive at ${said(end, keyFormat)}.`, card: answerText, ring: ['card'] });

  // Check: count the same journey another way, up to the next o'clock, whole hours, then the rest.
  const a = mod(60 - (start % 60), 60);
  const b = Math.floor((end - (end % 60) - (start + a)) / 60);
  const c = end % 60;
  if (b < 0) return null;
  const parts: string[] = [];
  if (a > 0) parts.push(`${a} min`);
  if (b > 0) parts.push(`${b} h`);
  if (c > 0) parts.push(`${c} min`);
  const check: TimeFrame[] = [{
    say: `Check: from ${said(start, fmt)}${a > 0 ? `, ${a} minutes to the next o'clock` : ''}${b > 0 ? `, ${plural(b, 'whole hour', 'whole hours')}` : ''}${c > 0 ? `, then ${c} minutes` : ''}. Together that is ${durationText(add)}, the whole journey.`,
    ledger: `${parts.join(' + ')} = ${durHM(add)}`,
    tick: true,
  }];
  return scene(id, spec, `${formatTime(start, fmt)} and ${durationText(add)} later`, answerText, frames, check);
}

/** "6 h 45 min", "5 h", "40 min": the ledger's way of writing a duration. */
export function durHM(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

/** Duration: from one time to another; hop up to the next o'clock, whole hours, then the minutes. */
export function buildDuration(id: string, spec: Extract<TimeSpec, { shape: 'duration' }>): TimeScene | null {
  const { start, format: fmt } = spec;
  const total = mod(spec.end - spec.start, DAY);
  if (total === 0) return null;
  const end = start + total;
  const a = mod(60 - (start % 60), 60);
  const endHour = end - (end % 60);
  const frames: TimeFrame[] = [
    { say: `We start at ${said(start, fmt)} and count on to ${said(end, fmt)}.`, dial: { id: 'main', at: start, format: fmt }, start: { at: start, tick: formatTime(start, fmt) } },
  ];
  const pieces: number[] = [];
  let cur = start;
  if (start + a > endHour || total < 60) {
    frames.push({ say: `${said(start, fmt)} to ${said(end, fmt)} is ${durationText(total)}.`, dial: { id: 'main', at: end, format: fmt }, hop: { from: start, to: end, label: hopLabel(total), tick: formatTime(end, fmt) } });
    pieces.push(total);
  } else {
    if (a > 0) {
      frames.push({
        say: `First up to the next o'clock: ${a} minutes take us to ${said(start + a, fmt)}.${crossing(start, start + a, fmt)}`,
        dial: { id: 'main', at: start + a, format: fmt },
        hop: { from: start, to: start + a, label: hopLabel(a), tick: formatTime(start + a, fmt) },
        ledger: `60 − ${start % 60} = ${a}`,
        ask: makeAsk(id, 'fill', `How many minutes take ${said(start, fmt)} up to the next o'clock?`, `${a}`, [`${start % 60}`, `${a + 10}`, `${Math.max(5, a - 10)}`],
          `The minute hand has ${a} minutes to go to reach the 12: 60 − ${start % 60} is ${a}.`),
      });
      pieces.push(a);
      cur = start + a;
    }
    const hours = (endHour - cur) / 60;
    if (hours > 0) {
      frames.push({
        say: `Then whole hours: ${plural(hours, 'hour', 'hours')} take us to ${said(endHour, fmt)}.${crossing(cur, endHour, fmt)}`,
        dial: { id: 'main', at: endHour, format: fmt },
        hop: { from: cur, to: endHour, label: hopLabel(hours * 60), tick: formatTime(endHour, fmt) },
      });
      pieces.push(hours * 60);
      cur = endHour;
    }
    if (end > cur) {
      frames.push({
        say: `And ${end - cur} minutes more to ${said(end, fmt)}.`,
        dial: { id: 'main', at: end, format: fmt },
        hop: { from: cur, to: end, label: hopLabel(end - cur), tick: formatTime(end, fmt) },
      });
      pieces.push(end - cur);
    }
  }
  const mins = pieces.filter((p) => p % 60 !== 0);
  const hrs = pieces.filter((p) => p % 60 === 0).reduce((s, p) => s + p / 60, 0);
  if (mins.length === 2) {
    const m = mins[0] + mins[1];
    if (m >= 60) {
      frames.push({ say: `Add the minutes: ${mins[0]} + ${mins[1]} is ${m}. That is 1 hour and ${m - 60} minutes.`, ledger: `${mins[0]} + ${mins[1]} = ${m}` });
      frames.push({ say: `So ${plural(hrs, 'hour', 'hours')} and 1 more is ${plural(hrs + 1, 'hour', 'hours')}.`, ledger: `${hrs} + 1 = ${hrs + 1}` });
    } else {
      frames.push({ say: `Add the minutes: ${mins[0]} + ${mins[1]} is ${m}.`, ledger: `${mins[0]} + ${mins[1]} = ${m}` });
    }
  }
  const answerText = durationText(total);
  frames.push({ say: `So it lasts ${answerText}.`, card: answerText, ring: ['card'] });
  const check: TimeFrame[] = [{
    say: `Check: ${said(start, fmt)} and ${answerText} more brings the clock to ${said(end, fmt)}.`,
    ledger: `${formatTime(start, fmt)} + ${durHM(total)} = ${formatTime(end, fmt)}`,
    tick: true,
  }];
  return scene(id, spec, `${formatTime(start, fmt)} to ${formatTime(end, fmt)}`, answerText, frames, check);
}

/** The 24-hour clock: after noon the hours keep counting (add 12); before noon they stay. */
export function buildTwentyFour(id: string, spec: Extract<TimeSpec, { shape: 'twentyFour' }>): TimeScene | null {
  const t = spec.time;
  const h = Math.floor(t / 60);
  const to: ClockFormat = spec.from === '12' ? '24' : '12';
  const answerText = formatTime(t, to);
  const after = h >= 12;
  const frames: TimeFrame[] = [
    { say: `Here is ${said(t, spec.from)} on the clock.`, dial: { id: 'main', at: t, format: spec.from } },
  ];
  const ask = makeAsk(id, 'noon', `Is ${said(t, spec.from)} before noon or after noon?`, after ? 'after noon' : 'before noon', [after ? 'before noon' : 'after noon'],
    after ? `It is after 12 noon, so it is a p.m. time.` : `It is before 12 noon, so it is an a.m. time.`);
  if (spec.from === '12') {
    if (after && h > 12) {
      frames.push({ say: `It is after noon. The 24-hour clock keeps counting after 12: ${h - 12} + 12 is ${h}.`, ledger: `${h - 12} + 12 = ${h}`, ask });
    } else if (after) {
      frames.push({ say: `It is the hour after noon, 12 o'clock. The hours stay at 12.`, ask });
    } else if (h === 0) {
      frames.push({ say: `It is the first hour after midnight. On the 24-hour clock that hour is 00.`, ask });
    } else {
      frames.push({ say: `It is before noon. The hours stay the same: ${h}.`, ask });
    }
    frames.push({ say: `So ${said(t, '12')} is ${formatTime(t, '24')} on the 24-hour clock.`, readout: { id: 'main', format: '24' } });
  } else {
    if (h > 12) {
      frames.push({ say: `${h} is more than 12, so it is after noon. Take 12 away: ${h} − 12 is ${h - 12}.`, ledger: `${h} − 12 = ${h - 12}`, ask });
    } else if (h === 12) {
      frames.push({ say: `12 o'clock is noon, so it is p.m. The hours stay at 12.`, ask });
    } else if (h === 0) {
      frames.push({ say: `00 is the hour after midnight: on the 12-hour clock it is 12, and a.m.`, ask });
    } else {
      frames.push({ say: `${h} is less than 12, so it is before noon. The hours stay: ${h}, and it is a.m.`, ask });
    }
    frames.push({ say: `The minutes do not change. So ${formatTime(t, '24')} is ${said(t, '12')}.`, readout: { id: 'main', format: '12' } });
  }
  frames.push({ say: `The answer is ${spec.from === '12' ? formatTime(t, '24') : said(t, '12')}.`, card: answerText, ring: ['card'] });
  const check: TimeFrame[] = [];
  if (h > 12) {
    check.push({
      say: spec.from === '12' ? `Check: back the other way, ${h} − 12 is ${h - 12}: ${said(t, '12')} again.` : `Check: back the other way, ${h - 12} + 12 is ${h}: ${formatTime(t, '24')} again.`,
      ledger: spec.from === '12' ? `${h} − 12 = ${h - 12}` : `${h - 12} + 12 = ${h}`,
      readout: { id: 'main', format: spec.from },
      tick: true,
    });
  } else {
    check.push({
      say: `Check: the hands show the same time on both clocks. Only the way we write it changed.`,
      readout: { id: 'main', format: spec.from },
      tick: true,
    });
  }
  return scene(id, spec, `${formatTime(t, spec.from)} on the ${to === '24' ? '24' : '12'}-hour clock`, answerText, frames, check);
}

/** A clock that gains or loses: the real clock and the odd one side by side. */
export function buildFastSlow(id: string, spec: Extract<TimeSpec, { shape: 'fastSlow' }>): TimeScene | null {
  const { set, at, perHour, unit, gains } = spec;
  if (at <= set) return null;
  const hours = (at - set) / 60;
  if (!Number.isInteger(hours) || hours < 1 || hours > 23) return null;
  const totalSmall = hours * perHour;
  if (unit === 'second' && totalSmall % 60 !== 0) return null;
  const off = unit === 'minute' ? totalSmall : totalSmall / 60;
  if (off < 1 || off >= 60) return null;
  const shows = gains ? at + off : at - off;
  const word = gains ? 'gains' : 'loses';
  const frames: TimeFrame[] = [
    {
      say: `At ${said(set, '12')} both clocks say the same time.`,
      dial: { id: 'real', at: set, format: '12', label: 'Real time' },
      start: { at: set, tick: format12(set) },
    },
    { say: `The other clock starts right too.`, dial: { id: 'odd', at: set, format: '12', label: gains ? 'Fast clock' : 'Slow clock' } },
  ];
  // The real time moves on, split at noon so the hours are easy to count.
  const noon = 720;
  const legs: number[] = set < noon && at > noon ? [noon - set, at - noon] : [at - set];
  let cur = set;
  for (const leg of legs) {
    frames.push({
      say: `${said(cur, '12')} to ${said(cur + leg, '12')} is ${plural(leg / 60, 'hour', 'hours')}.`,
      dial: { id: 'real', at: cur + leg, format: '12', label: 'Real time' },
      hop: { from: cur, to: cur + leg, label: hopLabel(leg), tick: format12(cur + leg) },
    });
    cur += leg;
  }
  if (legs.length === 2) frames.push({ say: `Together, ${legs[0] / 60} + ${legs[1] / 60} is ${hours} hours.`, ledger: `${legs[0] / 60} + ${legs[1] / 60} = ${hours}` });
  const unitWord = unit === 'minute' ? 'minutes' : 'seconds';
  frames.push({
    say: `Each hour it ${word} ${perHour} ${unitWord}. In ${hours} hours: ${hours} × ${perHour} is ${totalSmall} ${unitWord}.`,
    ledger: `${hours} × ${perHour} = ${totalSmall}`,
  });
  if (unit === 'second') frames.push({ say: `${totalSmall} seconds is ${off} minutes: ${totalSmall} ÷ 60 is ${off}.`, ledger: `${totalSmall} ÷ 60 = ${off}` });
  frames.push({
    say: gains ? `A clock that gains runs ahead, so it shows ${off} minutes more: ${said(shows, '12')}.` : `A clock that loses falls behind, so it shows ${off} minutes less: ${said(shows, '12')}.`,
    dial: { id: 'odd', at: set + (shows - set), format: '12', label: gains ? 'Fast clock' : 'Slow clock' },
    ask: makeAsk(id, 'ahead', `This clock ${word} time. Is it ahead of the real time or behind it?`, gains ? 'ahead' : 'behind', [gains ? 'behind' : 'ahead'],
      gains ? 'It gains, so it runs ahead of the real time.' : 'It loses, so it falls behind the real time.'),
  });
  const answerText = format12(shows);
  frames.push({ say: `So the clock shows ${said(shows, '12')}.`, card: answerText, ring: ['card'] });
  const check: TimeFrame[] = [{
    say: `Check: the clocks are ${off} minutes apart. ${unit === 'minute' ? `${off} ÷ ${perHour} is ${hours}` : `${off} × 60 is ${totalSmall}, and ${totalSmall} ÷ ${perHour} is ${hours}`}, one lot for every hour.`,
    ledger: unit === 'minute' ? `${off} ÷ ${perHour} = ${hours}` : `${totalSmall} ÷ ${perHour} = ${hours}`,
    tick: true,
  }];
  return scene(id, spec, `A clock that ${word} ${perHour} ${unitWord} an hour`, answerText, frames, check);
}

/** Together again: step along in the biggest gap until every gap fits, then the clock moves on. */
export function buildTogether(id: string, spec: Extract<TimeSpec, { shape: 'together' }>, things: string): TimeScene | null {
  const every = spec.every;
  const L = lcm(every);
  const big = Math.max(...every);
  if (L > 240 || L / big > 8 || every.some((e) => e < 2)) return null;
  const others = every.filter((e) => e !== big);
  const frames: TimeFrame[] = [
    { say: `They start together at ${said(spec.start, '12')}.`, dial: { id: 'main', at: spec.start, format: '12' }, start: { at: spec.start, tick: format12(spec.start) } },
    { say: `Step along in the biggest gap, ${big} minutes, and look for a time that the ${others.join(' and the ')}-minute ${others.length === 1 ? 'gap fits' : 'gaps fit'} too.`, note: `every ${every.join(', ')} min` },
  ];
  for (let t = big; t <= L; t += big) {
    const fits = others.every((e) => t % e === 0);
    const f: TimeFrame = {
      say: fits
        ? `${t} minutes: ${others.map((e) => `${t} ÷ ${e} is ${t / e}`).join(', and ')}. It fits!`
        : `${t} minutes. ${others.filter((e) => t % e !== 0).map((e) => `${e} does not go into ${t} exactly`).join(', and ')}.`,
      hop: { from: spec.start + t - big, to: spec.start + t, label: hopLabel(big), tick: format12(spec.start + t) },
      dial: { id: 'main', at: spec.start + t, format: '12' },
    };
    if (fits) {
      f.ledger = `${t / big} × ${big} = ${t}`;
      f.ask = makeAsk(id, 'both', `Which is the first number that ${every.join(every.length === 2 ? ' and ' : ', ')} ${every.length === 2 ? 'both go' : 'all go'} into exactly?`, `${L}`, [`${big}`, `${every.reduce((a, b) => a * b, 1)}`, `${L + big}`],
        `${L} is the first number that ${every.join(', ')} all go into exactly.`);
    }
    frames.push(f);
  }
  frames.push({ say: `${L >= 60 ? `${L} minutes is ${durationText(L)}. ` : ''}${said(spec.start, '12')} and ${durationText(L)} is ${said(spec.start + L, '12')}.` });
  const answerText = format12(spec.start + L);
  frames.push({ say: `So ${things ? `the ${things} are` : 'they are'} together again at ${said(spec.start + L, '12')}.`, card: answerText, ring: ['card'] });
  const check: TimeFrame[] = every.map((e, i) => ({
    say: i === 0 ? `Check: ${L} ÷ ${e} is ${L / e}, a whole number.` : `And ${L} ÷ ${e} is ${L / e}. Every gap fits ${L} exactly.`,
    ledger: `${L} ÷ ${e} = ${L / e}`,
    ...(i === every.length - 1 ? { tick: true } : {}),
  }));
  return scene(id, spec, `Every ${every.join(', ')} minutes`, answerText, frames, check);
}

const HAND_OF: Record<string, { hand: string; perTurn: number }> = {
  // big unit → how many big units one turn of the hand stands for (a day is two turns of the hour hand)
  hour: { hand: 'minute hand', perTurn: 1 },
  minute: { hand: 'second hand', perTurn: 1 },
  day: { hand: 'hour hand', perTurn: 0.5 },
};

/** Changing units: one turn of the hand for every hour (or minute); two for every day. */
export function buildConvert(id: string, spec: Extract<TimeSpec, { shape: 'convert' }>): TimeScene | null {
  const next = UNIT_NEXT[spec.big];
  const hand = HAND_OF[spec.big];
  if (!next || !hand) return null;
  const f = next.factor;
  const bigName = (n: number) => unitName(spec.big, n);
  const smallName = (n: number) => unitName(spec.small, n);
  const turnsPer = spec.big === 'day' ? 2 : 1;
  const frames: TimeFrame[] = [];
  const check: TimeFrame[] = [];
  const fact = spec.big === 'day'
    ? `1 day is 24 hours: the hour hand goes round twice, once for the day and once for the night.`
    : `1 ${bigName(1)} is ${f} ${smallName(f)}: the ${hand.hand} goes once round the clock.`;
  let answerText: string;
  if (spec.toSmall) {
    const B = spec.bigCount;
    const S = spec.smallCount;
    if (B < 1 || B > 30) return null;
    const total = B * f + S;
    frames.push({
      say: fact,
      turns: { unit: spec.big, turns: 0, part: 0, per: f, small: spec.small },
      note: `1 ${bigName(1)} = ${f} ${smallName(f)}`,
      ask: makeAsk(id, 'fact', `How many ${smallName(2)} are there in 1 ${bigName(1)}?`, `${f}`, f === 60 ? ['100', '24'] : ['12', '60'],
        spec.big === 'day' ? 'The hour hand goes round twice in a day: 12 and 12 make 24 hours.' : `The ${hand.hand} passes ${f} little marks to go once round: ${f}.`),
    });
    frames.push({
      say: `${plural(B, bigName(1), bigName(2))}: the hand goes round ${spec.big === 'day' ? `twice for each day, ${B * turnsPer} times` : plural(B, 'time', 'times')}. ${B} × ${f} is ${B * f} ${smallName(2)}.`,
      turns: { unit: spec.big, turns: B * turnsPer, part: 0, per: f, small: spec.small },
      ledger: `${B} × ${f} = ${B * f}`,
    });
    if (S > 0) {
      frames.push({
        say: `And ${S} ${smallName(S)} more: ${B * f} + ${S} is ${total}.`,
        turns: { unit: spec.big, turns: B * turnsPer, part: S, per: f, small: spec.small },
        ledger: `${B * f} + ${S} = ${total}`,
      });
    }
    answerText = `${total} ${smallName(total)}`;
    frames.push({ say: `So that is ${total} ${smallName(total)}.`, card: answerText, ring: ['card'] });
    check.push(S > 0
      ? { say: `Check: take the ${S} back off: ${total} − ${S} is ${B * f}, and ${B * f} ÷ ${f} is ${B}. ${plural(B, bigName(1), bigName(2))}.`, ledger: `${B * f} ÷ ${f} = ${B}`, tick: true }
      : { say: `Check: ${total} ÷ ${f} is ${B}. ${plural(B, bigName(1), bigName(2))}.`, ledger: `${total} ÷ ${f} = ${B}`, tick: true });
  } else {
    const T = spec.bigCount; // in the small unit
    const H = Math.floor(T / f);
    const R = T - H * f;
    if (H < 1 || H > 30 || spec.big === 'day') return null;
    frames.push({
      say: fact,
      turns: { unit: spec.big, turns: 0, part: 0, per: f, small: spec.small },
      note: `1 ${bigName(1)} = ${f} ${smallName(f)}`,
    });
    frames.push({
      say: `${T} ${smallName(T)}: the hand goes round ${plural(H, 'whole time', 'whole times')}. ${H} × ${f} is ${H * f}.`,
      turns: { unit: spec.big, turns: H, part: 0, per: f, small: spec.small },
      ledger: `${H} × ${f} = ${H * f}`,
      ask: makeAsk(id, 'turns', `How many whole times does the hand go round in ${T} ${smallName(T)}?`, `${H}`, [`${H + 1}`, `${Math.max(0, H - 1)}`],
        `${H} turns make ${H * f} ${smallName(2)}, and one more turn would be ${(H + 1) * f}, too many.`),
    });
    if (R > 0) frames.push({ say: `${R} ${smallName(R)} are left over: ${T} − ${H * f} is ${R}.`, turns: { unit: spec.big, turns: H, part: R, per: f, small: spec.small }, ledger: `${T} − ${H * f} = ${R}` });
    answerText = R > 0 ? `${H} ${bigName(H)} ${R} ${smallName(R)}` : `${H} ${bigName(H)}`;
    frames.push({ say: `So that is ${answerText}.`, card: answerText, ring: ['card'] });
    check.push({ say: `Check: ${H} × ${f} is ${H * f}${R > 0 ? `, and ${R} more is ${T}` : ''}. All ${T} ${smallName(T)}.`, ledger: R > 0 ? `${H * f} + ${R} = ${T}` : `${H} × ${f} = ${T}`, tick: true });
  }
  const title = spec.toSmall
    ? `${spec.bigCount} ${bigName(spec.bigCount)}${spec.smallCount ? ` ${spec.smallCount} ${smallName(spec.smallCount)}` : ''} in ${smallName(2)}`
    : `${spec.bigCount} ${smallName(spec.bigCount)} in ${bigName(2)}`;
  return scene(id, spec, title, answerText, frames, check);
}
