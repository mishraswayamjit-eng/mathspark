'use client';

/**
 * The time board (Living Maths board 'time'; design/living-maths/boards/time.md).
 *
 * Clock scenes: an analogue face whose hands sweep forward (through midnight too) with a digital
 * read-out under it that counts as they go, a second face for a clock that gains or loses, and a
 * time line under them whose hops are drawn the same width ("+ 15 min", "+ 2 h"). For changing
 * units, one hand goes round once for every hour (or minute; twice for every day) with a counter.
 *
 * Calendar scenes: a month page whose dates light up (given, jumps of 7, days counted, the
 * answer, the extra days), a row of the seven weekdays with a marker that steps along, a strip
 * of whole weeks and the days left over, and a row of years for the same date in later years.
 *
 * Under both, the ledger of sums and the answer card. Everything drawn is decorative
 * (`aria-hidden`): the live line under the board says what it shows. Colours are design tokens
 * only. Only the latest move animates (GSAP); with reduced motion, or when stepping back, every
 * move simply appears. Geometry: src/lib/living/time/board.ts.
 */

import { useLayoutEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { useStageRoom } from '../tape/room';
import type { LivingBoardProps } from '../boardViews';
import {
  CHAR_W, LABEL_PX, SIDE_CHAR_W, cellOf, handAngles, ledgerRows, timeBoardAt, timeLayout, turnAngle,
  type DateTone, type TimeBoardState, type TimeLayout,
} from '@/lib/living/time/board';
import { MONTHS, WEEKDAYS, WEEKDAY_SHORT } from '@/lib/living/time/calendar';
import { formatTime, unitName } from '@/lib/living/time/clock';
import type { DialId, TimeScene } from '@/lib/living/time/types';

const TOPIC = 'var(--t-deep, var(--color-topic-comparing-deep))';
const TOPIC_SOFT = 'color-mix(in srgb, var(--t-deep, var(--color-topic-comparing-deep)) 18%, var(--color-card))';
const SUCCESS_SOFT = 'color-mix(in srgb, var(--color-success) 24%, var(--color-card))';
const HINT_SOFT = 'color-mix(in srgb, var(--color-hint) 30%, var(--color-card))';
const ACTION_SOFT = 'color-mix(in srgb, var(--color-action) 12%, var(--color-card))';

const TONE_FILL: Record<DateTone, string> = {
  given: 'var(--color-card)',
  hop: TOPIC_SOFT,
  count: 'var(--color-soft)',
  answer: SUCCESS_SOFT,
  extra: HINT_SOFT,
};
const TONE_STROKE: Record<DateTone, string> = {
  given: 'var(--color-action)',
  hop: TOPIC,
  count: 'var(--color-line)',
  answer: 'var(--color-success)',
  extra: 'var(--color-hint)',
};

function describe(scene: TimeScene, s: TimeBoardState): string {
  const parts: string[] = [];
  for (const [id, d] of Array.from(s.dials.entries())) {
    const fmt = s.readout.get(id) ?? d.format;
    parts.push(`${d.label ? `${d.label}: ` : 'The clock shows '}${formatTime(d.at, fmt)}.`);
  }
  if (s.turns) parts.push(`The hand has gone round ${s.turns.turns} ${s.turns.turns === 1 ? 'time' : 'times'}${s.turns.part ? ` and ${s.turns.part} ${unitName(s.turns.small, s.turns.part)} more` : ''}.`);
  if (s.hops.length) parts.push(`Time line: ${[s.start?.tick, ...s.hops.map((h) => `${h.label} to ${h.tick}`)].filter(Boolean).join(', ')}.`);
  if (s.page) {
    const name = s.page.month === 0 ? 'A month' : `${MONTHS[s.page.month - 1]}${s.page.year !== null ? ` ${s.page.year}` : ''}`;
    const lit = Array.from(s.dates.entries()).filter(([, t]) => t !== 'count').map(([d]) => d);
    parts.push(`${name}${lit.length ? `, dates marked: ${lit.join(', ')}` : ''}.`);
  }
  if (s.wheel) parts.push(`The weekday marker is on ${WEEKDAYS[s.wheel.at]}.`);
  if (s.weeks) parts.push(`${s.weeks.total} days: ${s.weeks.weeks} whole weeks and ${s.weeks.left} days left over.`);
  if (s.years.length) parts.push(`Years: ${s.years.map((y) => `${y.year} ${WEEKDAYS[y.weekday]}`).join(', ')}.`);
  if (s.card) parts.push(`Answer: ${s.card}.`);
  else if (s.note) parts.push(`Working: ${s.note}.`);
  if (s.ledger.length) parts.push(`Sum: ${s.ledger[s.ledger.length - 1]}.`);
  if (!parts.length) parts.push(scene.title);
  return parts.join(' ');
}

function Face({ id, layout, s, scene }: { id: DialId; layout: TimeLayout; s: TimeBoardState; scene: TimeScene }) {
  const g = layout.dials[id];
  const ro = layout.readouts[id];
  if (!g || !ro) return null;
  const d = s.dials.get(id);
  const turning = id === 'main' && !!s.turns;
  const shown = !!d || turning;
  const { cx, cy, r } = g;
  const ang = d ? handAngles(d.at) : { hour: 0, minute: 0 };
  const turnHand = s.turns ? turnAngle(s.turns) * (s.turns.unit === 'day' ? 0.5 : 1) : 0;
  const handLen = s.turns?.unit === 'day' ? 0.52 : 0.78;
  const fmt = d ? s.readout.get(id) ?? d.format : '12';
  const label = d?.label ?? scene.lines.flatMap((l) => l.frames).find((f) => f.dial?.id === id && f.dial.label)?.dial?.label;
  return (
    <g data-face={id} style={{ opacity: shown ? 1 : 0.25 }}>
      {label ? <text x={cx} y={cy - r - 8} textAnchor="middle" fontSize={LABEL_PX} fontWeight={700} fill="var(--color-ink-muted)">{label}</text> : null}
      <circle cx={cx} cy={cy} r={r} fill="var(--color-card)" stroke="var(--color-ink)" strokeWidth={3} />
      {Array.from({ length: 60 }, (_, i) => {
        const a = (i * 6 * Math.PI) / 180;
        const big = i % 5 === 0;
        const r1 = r - (big ? 9 : 5);
        return <line key={i} x1={cx + r1 * Math.sin(a)} y1={cy - r1 * Math.cos(a)} x2={cx + (r - 2) * Math.sin(a)} y2={cy - (r - 2) * Math.cos(a)} stroke={big ? 'var(--color-ink)' : 'var(--color-line)'} strokeWidth={big ? 2 : 1} />;
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const n = i + 1;
        const a = (n * 30 * Math.PI) / 180;
        const rr = r - 21;
        return <text key={n} x={cx + rr * Math.sin(a)} y={cy - rr * Math.cos(a) + r * 0.08} textAnchor="middle" fontSize={Math.max(LABEL_PX, Math.round(r * 0.24))} fontWeight={700} fill="var(--color-ink)">{n}</text>;
      })}
      {turning ? (
        <g data-hand="turn" transform={`rotate(${turnHand} ${cx} ${cy})`}>
          <line x1={cx} y1={cy + 8} x2={cx} y2={cy - r * handLen} stroke="var(--color-action)" strokeWidth={4} strokeLinecap="round" />
        </g>
      ) : (
        <>
          <g data-hand="hour" transform={`rotate(${ang.hour} ${cx} ${cy})`}>
            <line x1={cx} y1={cy + 6} x2={cx} y2={cy - r * 0.5} stroke="var(--color-ink)" strokeWidth={6} strokeLinecap="round" />
          </g>
          <g data-hand="minute" transform={`rotate(${ang.minute} ${cx} ${cy})`}>
            <line x1={cx} y1={cy + 8} x2={cx} y2={cy - r * 0.78} stroke={id === 'odd' ? 'var(--color-retry)' : 'var(--color-action)'} strokeWidth={4} strokeLinecap="round" />
          </g>
        </>
      )}
      <circle cx={cx} cy={cy} r={5} fill="var(--color-ink)" />
      <rect x={ro.x + 8} y={ro.y} width={ro.w - 16} height={ro.h} rx={8} fill={ACTION_SOFT} stroke="var(--color-line)" strokeWidth={1.5} />
      {turning && s.turns ? (
        <text data-readout={id} x={cx} y={ro.y + ro.h / 2 + 7} textAnchor="middle" fontSize={19} fontWeight={800} fill="var(--color-ink)">
          {`${s.turns.turns} ${s.turns.turns === 1 ? 'turn' : 'turns'}${s.turns.part ? ` + ${s.turns.part}` : ''}`}
        </text>
      ) : (
        <text data-readout={id} x={cx} y={ro.y + ro.h / 2 + 8} textAnchor="middle" fontSize={22} fontWeight={800} fill="var(--color-ink)" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {d ? formatTime(d.at, fmt) : ''}
        </text>
      )}
    </g>
  );
}

function TimeLine({ layout, s }: { layout: TimeLayout; s: TimeBoardState }) {
  const L = layout.line;
  if (!L || (!s.start && s.hops.length === 0)) return null;
  const yb = L.baseline;
  const font = Math.max(LABEL_PX, Math.min(16, L.hop / 4.6));
  // Staggered: every other label one row further from the line, so neighbours never overlap.
  const lift = (row: number) => (L.stagger && row % 2 === 1 ? 18 : 0);
  const x0 = L.x;
  return (
    <g data-line="">
      <line x1={x0} y1={yb} x2={x0 + Math.max(1, s.hops.length) * L.hop} y2={yb} stroke="var(--color-line)" strokeWidth={3} strokeLinecap="round" />
      {s.start ? (
        <g>
          <line x1={x0} y1={yb - 7} x2={x0} y2={yb + 7} stroke="var(--color-ink)" strokeWidth={2.5} />
          <text x={x0} y={yb + 24} textAnchor="start" fontSize={font} fontWeight={700} fill="var(--color-ink)">{s.start.tick}</text>
        </g>
      ) : null}
      {s.hops.map((h, i) => {
        const a = x0 + i * L.hop;
        const b = a + L.hop;
        const last = i === s.hops.length - 1;
        return (
          <g key={i} data-hop={i}>
            <path data-arc="" d={`M ${a + 2} ${yb - 3} Q ${(a + b) / 2} ${yb - 38} ${b - 2} ${yb - 3}`} fill="none" stroke={TOPIC} strokeWidth={2.5} strokeLinecap="round" />
            <text data-hop-label="" x={(a + b) / 2} y={yb - 27 - lift(i)} textAnchor="middle" fontSize={font} fontWeight={800} fill={TOPIC} stroke="var(--color-card)" strokeWidth={3} paintOrder="stroke">{h.label}</text>
            <line x1={b} y1={yb - 7} x2={b} y2={yb + 7} stroke="var(--color-ink)" strokeWidth={2.5} />
            <text x={b} y={yb + 24 + lift(i + 1)} textAnchor={last ? 'end' : 'middle'} fontSize={font} fontWeight={last ? 800 : 600} fill={last ? 'var(--color-ink)' : 'var(--color-ink-muted)'}>{h.tick}</text>
          </g>
        );
      })}
    </g>
  );
}

function Page({ layout, s }: { layout: TimeLayout; s: TimeBoardState }) {
  const P = layout.page;
  const p = s.page;
  if (!P || !p) return null;
  const title = p.month === 0 ? 'This month' : `${MONTHS[p.month - 1]}${p.year !== null ? ` ${p.year}` : ''}`;
  const top = P.y + 28 + (p.first >= 0 ? P.head : 0);
  const c = P.cell;
  const dateFont = Math.max(LABEL_PX, Math.round(c * 0.44));
  return (
    <g data-page={`${p.year ?? ''}-${p.month}`}>
      <text x={P.x + 2} y={P.y + 20} fontSize={18} fontWeight={800} fill="var(--color-ink)">{title}</text>
      {p.first >= 0
        ? WEEKDAY_SHORT.map((w, i) => (
          <text key={w} x={P.x + i * c + c / 2} y={P.y + 28 + 16} textAnchor="middle" fontSize={LABEL_PX} fontWeight={700} fill={i === 0 ? TOPIC : 'var(--color-ink-muted)'}>{w}</text>
        ))
        : null}
      {Array.from({ length: p.length }, (_, i) => {
        const day = i + 1;
        const { col, row } = cellOf(p, day);
        const tone = s.dates.get(day);
        const ringed = s.ring.has(`date:${day}`);
        const x = P.x + col * c;
        const y = top + row * c;
        return (
          <g key={day} data-day={day} data-tone={tone}>
            <rect x={x + 1.5} y={y + 1.5} width={c - 3} height={c - 3} rx={6}
              fill={tone ? TONE_FILL[tone] : 'var(--color-card)'}
              stroke={ringed ? 'var(--color-success)' : tone ? TONE_STROKE[tone] : 'var(--color-line)'}
              strokeWidth={ringed ? 3 : tone && tone !== 'count' ? 2.2 : 1} />
            <text x={x + c / 2} y={y + c / 2 + dateFont * 0.36} textAnchor="middle" fontSize={dateFont} fontWeight={tone && tone !== 'count' ? 800 : 600} fill="var(--color-ink)">{day}</text>
          </g>
        );
      })}
      {p.month === 0 ? (() => {
        const { col, row } = cellOf(p, p.length + 1);
        return <text x={P.x + col * c + c / 2} y={top + row * c + c / 2 + 5} textAnchor="middle" fontSize={dateFont} fill="var(--color-ink-muted)">…</text>;
      })() : null}
    </g>
  );
}

function Wheel({ layout, s }: { layout: TimeLayout; s: TimeBoardState }) {
  const B = layout.wheel;
  if (!B || !s.wheel) return null;
  const w = B.w / 7;
  return (
    <g data-wheel="">
      {WEEKDAY_SHORT.map((d, i) => (
        <g key={d}>
          <rect x={B.x + i * w + 2} y={B.y + 2} width={w - 4} height={B.h - 4} rx={10} fill={i === s.wheel!.from ? TOPIC_SOFT : 'var(--color-soft)'} stroke="var(--color-line)" strokeWidth={1} />
          <text x={B.x + i * w + w / 2} y={B.y + B.h / 2 + 6} textAnchor="middle" fontSize={16} fontWeight={i === s.wheel!.at ? 800 : 600} fill="var(--color-ink)">{d}</text>
        </g>
      ))}
      <rect data-marker="" x={B.x + s.wheel.at * w + 1} y={B.y + 1} width={w - 2} height={B.h - 2} rx={11} fill="none"
        stroke={s.ring.has('wheel') ? 'var(--color-success)' : 'var(--color-action)'} strokeWidth={3} />
    </g>
  );
}

function Weeks({ layout, s }: { layout: TimeLayout; s: TimeBoardState }) {
  const B = layout.weeks;
  const k = s.weeks;
  if (!B || !k) return null;
  const cell = 28;
  const leftW = k.left * (cell + 3);
  const weeksW = k.weeks > 0 ? B.w - leftW - 6 : 0;
  return (
    <g data-weeks="">
      {k.weeks > 0 ? (
        <g>
          <rect x={B.x} y={B.y} width={weeksW} height={B.h} rx={8} fill={TOPIC_SOFT} stroke={TOPIC} strokeWidth={2} />
          <text x={B.x + weeksW / 2} y={B.y + B.h / 2 + 5} textAnchor="middle" fontSize={17} fontWeight={800} fill="var(--color-ink)">
            {`${k.weeks} ${k.weeks === 1 ? 'week' : 'weeks'} = ${k.weeks * 7} days`}
          </text>
        </g>
      ) : null}
      {Array.from({ length: k.left }, (_, i) => (
        <g key={i} data-left={i}>
          <rect x={B.x + weeksW + 6 + i * (cell + 3)} y={B.y + 2} width={cell} height={B.h - 4} rx={6} fill={HINT_SOFT} stroke="var(--color-hint)" strokeWidth={2} />
          <text x={B.x + weeksW + 6 + i * (cell + 3) + cell / 2} y={B.y + B.h / 2 + 6} textAnchor="middle" fontSize={16} fontWeight={800} fill="var(--color-ink)">{i + 1}</text>
        </g>
      ))}
    </g>
  );
}

function Years({ layout, s }: { layout: TimeLayout; s: TimeBoardState }) {
  const B = layout.years;
  if (!B || s.years.length === 0) return null;
  const w = Math.min(80, B.w / B.perRow);
  const ringed = s.ring.has('years');
  return (
    <g data-years="">
      {s.years.map((y, i) => {
        const x = B.x + (i % B.perRow) * w;
        const top = B.y + Math.floor(i / B.perRow) * B.rowH;
        const last = i === s.years.length - 1;
        return (
          <g key={y.year} data-year={i}>
            {y.step > 0 ? (
              <text x={x} y={top - 4} textAnchor="middle" fontSize={LABEL_PX} fontWeight={800} fill={y.leap ? 'var(--color-hint-ink)' : 'var(--color-ink-muted)'}>{`+${y.step}`}</text>
            ) : null}
            <rect x={x + 2} y={top} width={w - 4} height={48} rx={8} fill={y.leap ? HINT_SOFT : 'var(--color-soft)'}
              stroke={last && ringed ? 'var(--color-success)' : 'var(--color-line)'} strokeWidth={last && ringed ? 3 : 1} />
            <text x={x + w / 2} y={top + 20} textAnchor="middle" fontSize={Math.max(LABEL_PX, Math.min(17, w / 3))} fontWeight={800} fill="var(--color-ink)">{y.year}</text>
            <text x={x + w / 2} y={top + 40} textAnchor="middle" fontSize={LABEL_PX} fontWeight={600} fill="var(--color-ink-muted)">{WEEKDAY_SHORT[y.weekday]}</text>
          </g>
        );
      })}
    </g>
  );
}

function Side({ layout, s }: { layout: TimeLayout; s: TimeBoardState }) {
  const B = layout.side;
  const text = s.card ?? s.note;
  if (!text || B.w < 40) return null;
  const card = !!s.card;
  const font = Math.max(LABEL_PX, Math.min(card ? 24 : 18, (B.w - 14) / (text.length * SIDE_CHAR_W)));
  return (
    <g data-side={card ? 'card' : 'note'}>
      <rect x={B.x} y={B.y} width={B.w} height={B.h} rx={12}
        fill={card ? 'var(--color-card)' : HINT_SOFT}
        stroke={card && s.ring.has('card') ? 'var(--color-success)' : 'var(--color-line)'} strokeWidth={card && s.ring.has('card') ? 3 : 1.5} />
      <text x={B.x + B.w / 2} y={B.y + B.h / 2 + font * 0.36} textAnchor="middle" fontSize={font} fontWeight={800} fill={card ? 'var(--color-ink)' : 'var(--color-hint-ink)'}>{text}</text>
      {card && s.tick === -1 ? <text data-tick="" x={B.x + B.w - 4} y={B.y - 4} textAnchor="end" fontSize={18} fontWeight={800} fill="var(--color-success)">✓</text> : null}
    </g>
  );
}

function Ledger({ layout, s }: { layout: TimeLayout; s: TimeBoardState }) {
  const B = layout.ledger;
  // A line too long for LABEL_PX takes two rows (./board.ts ledgerRows); the latest rows show.
  const rows = s.ledger.flatMap((line, index) => {
    const ticked = s.tick === index;
    const parts = ledgerRows(line, ticked, B.w);
    return parts.map((text, k) => ({ text, index, ticked: ticked && k === parts.length - 1 }));
  });
  const start = Math.max(0, rows.length - B.rows);
  const shown = rows.slice(start);
  const latestIndex = s.ledger.length - 1;
  const draw = (row: (typeof rows)[number], i: number) => {
    const font = Math.max(LABEL_PX, Math.min(20, (B.w - 8) / ((row.text.length + (row.ticked ? 3 : 0)) * CHAR_W)));
    const on = s.tick === row.index;
    return (
      <text key={start + i} x={B.x + 4} y={B.y + i * B.rowH + 21} fontSize={font} fontWeight={800} opacity={row.index === latestIndex || on ? 1 : 0.6}
        fill={on ? 'var(--color-success)' : 'var(--color-ink)'} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {row.text}{row.ticked ? '  ✓' : ''}
      </text>
    );
  };
  // The latest line's rows move in together.
  return (
    <g data-ledger="">
      {shown.map((row, i) => (row.index === latestIndex ? null : draw(row, i)))}
      <g data-ledger-latest="">
        {shown.map((row, i) => (row.index === latestIndex ? draw(row, i) : null))}
      </g>
    </g>
  );
}

export default function TimeBoard({ scene, cursor, cursorKey, animate, reducedMotion, size }: LivingBoardProps<TimeScene>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const room = useStageRoom(rootRef, size);
  const state = useMemo(() => timeBoardAt(scene, cursor), [scene, cursor]);
  const layout = useMemo(() => timeLayout(scene), [scene]);
  const prevRef = useRef<TimeBoardState | null>(null);
  const lastKey = useRef(-1);

  useLayoutEffect(() => {
    if (room === undefined) return undefined;
    const host = rootRef.current;
    if (!host) return undefined;
    const prev = prevRef.current;
    prevRef.current = state;
    const fresh = lastKey.current !== cursorKey;
    lastKey.current = cursorKey;
    if (!animate || reducedMotion || !fresh || !prev || !state.frame) return undefined;
    const f = state.frame;
    const q = (sel: string) => host.querySelector<SVGElement>(sel);
    const qa = (sel: string) => Array.from(host.querySelectorAll<SVGElement>(sel));
    const tweens: gsap.core.Animation[] = [];
    const track = (t: gsap.core.Animation) => { tweens.push(t); };
    let t = 0;

    // Hands sweep forward from where they were; the read-out counts with them.
    if (f.dial) {
      const id = f.dial.id;
      const before = prev.dials.get(id);
      const g = layout.dials[id];
      const hour = q(`[data-face="${id}"] [data-hand="hour"]`);
      const minute = q(`[data-face="${id}"] [data-hand="minute"]`);
      const readout = q(`[data-readout="${id}"]`);
      const fmt = state.readout.get(id) ?? f.dial.format;
      if (g && hour && minute && before && before.at !== f.dial.at) {
        const proxy = { m: before.at };
        const apply = () => {
          const a = handAngles(proxy.m);
          hour.setAttribute('transform', `rotate(${a.hour} ${g.cx} ${g.cy})`);
          minute.setAttribute('transform', `rotate(${a.minute} ${g.cx} ${g.cy})`);
          if (readout) readout.textContent = formatTime(Math.round(proxy.m), fmt);
        };
        apply();
        const dur = Math.min(1.8, 0.6 + Math.abs(f.dial.at - before.at) / 400);
        track(gsap.to(proxy, { m: f.dial.at, duration: dur, ease: 'power1.inOut', onUpdate: apply }));
        t = Math.max(t, dur * 0.6);
      } else if (!before) {
        const face = q(`[data-face="${id}"]`);
        if (face) track(gsap.fromTo(face, { opacity: 0.25 }, { opacity: 1, duration: 0.4 }));
      }
    }
    if (f.readout) {
      const el = q(`[data-readout="${f.readout.id}"]`);
      if (el) track(gsap.fromTo(el, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }));
    }
    if (f.turns && prev.turns) {
      const g = layout.dials.main;
      const hand = q('[data-hand="turn"]');
      if (g && hand) {
        const k = f.turns.unit === 'day' ? 0.5 : 1;
        const proxy = { a: turnAngle(prev.turns) * k };
        const end = turnAngle(f.turns) * k;
        const apply = () => hand.setAttribute('transform', `rotate(${proxy.a} ${g.cx} ${g.cy})`);
        apply();
        const dur = Math.min(2.4, 0.5 + Math.abs(end - proxy.a) / 900);
        track(gsap.to(proxy, { a: end, duration: dur, ease: 'power1.inOut', onUpdate: apply }));
        t = Math.max(t, dur * 0.7);
      }
    }
    if (f.hop) {
      const i = state.hops.length - 1;
      const arc = q(`[data-hop="${i}"] [data-arc]`) as SVGPathElement | null;
      if (arc && typeof arc.getTotalLength === 'function') {
        const len = arc.getTotalLength();
        track(gsap.fromTo(arc, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.out', clearProps: 'strokeDasharray,strokeDashoffset' }));
      }
      const lab = qa(`[data-hop="${i}"] text`);
      if (lab.length) track(gsap.fromTo(lab, { opacity: 0 }, { opacity: 1, duration: 0.35, delay: 0.35 }));
    }
    if (f.page && (!prev.page || prev.page.month !== f.page.month || prev.page.year !== f.page.year)) {
      const el = q('[data-page]');
      if (el) track(gsap.fromTo(el, { opacity: 0, x: 16 }, { opacity: 1, x: 0, duration: 0.4, ease: 'power2.out' }));
      t = Math.max(t, 0.3);
    }
    if (f.dates?.length) {
      const els = f.dates.map((d) => q(`[data-day="${d.day}"] rect`)).filter((e): e is SVGElement => !!e);
      if (els.length) track(gsap.fromTo(els, { opacity: 0.2 }, { opacity: 1, duration: 0.3, delay: t, stagger: Math.min(0.05, 0.9 / els.length) }));
    }
    if (f.wheel && f.wheel.steps > 0) {
      const B = layout.wheel;
      const marker = q('[data-marker]');
      if (B && marker) {
        const w = B.w / 7;
        const tl = gsap.timeline({ delay: t });
        const startX = B.x + f.wheel.from * w + 1;
        marker.setAttribute('x', String(startX));
        for (let k = 1; k <= f.wheel.steps; k++) {
          const day = (((f.wheel.from + (f.wheel.back ? -k : k)) % 7) + 7) % 7;
          tl.to(marker, { attr: { x: B.x + day * w + 1 }, duration: day === 0 && !f.wheel.back ? 0.05 : 0.28, ease: 'power1.inOut' });
        }
        track(tl);
        t += 0.28 * f.wheel.steps;
      }
    }
    if (f.weeks) {
      const el = q('[data-weeks]');
      if (el) track(gsap.fromTo(el, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.45, delay: t }));
    }
    if (f.year) {
      const el = q(`[data-year="${state.years.length - 1}"]`);
      if (el) track(gsap.fromTo(el, { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.4, delay: t, ease: 'power2.out' }));
    }
    if (f.card || f.note !== undefined) {
      const el = q('[data-side]');
      if (el) track(gsap.fromTo(el, { opacity: 0, scale: 0.85, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.45, delay: t + 0.1, ease: 'back.out(1.8)' }));
    }
    if (f.ledger) {
      const el = q('[data-ledger-latest]');
      if (el) track(gsap.fromTo(el, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.4, delay: t + 0.1 }));
    }
    if (f.tick) {
      const el = q('[data-tick]');
      if (el) track(gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.4, delay: t + 0.3 }));
    }
    return () => tweens.forEach((tw) => tw.progress(1).kill());
    // One run per move; the board state comes from the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorKey, room]);

  const faces = (Object.keys(layout.dials) as DialId[]);
  return (
    <div
      ref={rootRef}
      data-board-fit="stage"
      data-board-layout={room ? 'stage' : 'phone'}
      className="relative w-full overflow-hidden font-sans"
      style={{ height: room ? room.h : undefined, background: 'var(--color-card)', color: 'var(--color-ink)' }}
    >
      <svg
        viewBox={`0 0 ${layout.w} ${layout.h}`}
        width="100%"
        height={room ? room.h : undefined}
        preserveAspectRatio="xMidYMid meet"
        className="block mx-auto"
        style={{ maxWidth: room ? undefined : 480 }}
        aria-hidden="true"
      >
        {faces.map((id) => <Face key={id} id={id} layout={layout} s={state} scene={scene} />)}
        <TimeLine layout={layout} s={state} />
        <Page layout={layout} s={state} />
        <Wheel layout={layout} s={state} />
        <Weeks layout={layout} s={state} />
        <Years layout={layout} s={state} />
        <Side layout={layout} s={state} />
        <Ledger layout={layout} s={state} />
      </svg>
      <p className="sr-only" aria-live="polite">{describe(scene, state)}</p>
    </div>
  );
}
