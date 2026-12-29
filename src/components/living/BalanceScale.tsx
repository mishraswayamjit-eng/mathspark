'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';

/**
 * The concrete twin of an equation: a balance with each side on a pan.
 *
 * It stays level while the equation stays true. When both sides change by the
 * same amount it wobbles and settles, so the child sees that nothing tipped.
 * When only one side changes it tips, and that is how a move that doesn't
 * work is shown: by what happens, never by being told it is wrong.
 *
 * Two drawings, one motion:
 *   - the phone drawing (no `box`): a 320-unit picture, as it has always been;
 *   - the stage drawing (`box`, in screen pixels): drawn one unit to one pixel so the
 *     pans and labels are measured in real sizes. Each side's label sits on a weight in
 *     its pan, at 17px or more, wrapping after a sign onto up to three lines.
 */

export type ScaleMotion =
  | { kind: 'still' }
  | { kind: 'settle' }
  | { kind: 'tip'; drops: 'left' | 'right' }
  | { kind: 'level' };

interface Props {
  left: string;
  right: string;
  motion: ScaleMotion;
  /** Changes whenever the motion should play again. */
  motionKey: number;
  reducedMotion: boolean;
  /** The stage drawing: the room it has, in pixels. Without it, the phone drawing. */
  box?: { w: number; h: number };
  /** Stage drawing only: the fill of each side's weight (matching the working's left and right zones). */
  tints?: { left: string; right: string };
}

const W = 320;
const PIVOT = { x: 160, y: 58 };
const ARM = 100;
const HANG = 46;
const PAN_W = 116;

/** Shrink the label to fit the pan. */
function labelSize(text: string): number {
  return Math.max(9, Math.min(17, (PAN_W - 14) / (Math.max(1, text.length) * 0.56)));
}

/** The smallest a stage label may be, in px. */
const STAGE_MIN_PX = 17;
const STAGE_MAX_PX = 30;
/** A rough width of one character of the display face, in em. */
const CH_EM = 0.56;

/**
 * A side's text in at most `n` lines, broken only after a sign outside brackets
 * ("a + (a + 5)" / "+ (a + 3)"), as evenly as it goes.
 */
function breakLines(text: string, n: number): string[] {
  if (n <= 1) return [text];
  // Places a line may start: at a + or − outside brackets.
  const cuts: number[] = [];
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if ((ch === '+' || ch === '−') && depth === 0 && i > 0 && text.charAt(i - 1) === ' ') cuts.push(i);
  }
  if (cuts.length === 0) return [text];
  let best: string[] = [text];
  let bestLong = text.length;
  // Try every way of choosing up to n − 1 cuts (sides are short, so this stays tiny).
  const choose = (from: number, left: number, picked: number[]) => {
    const parts: string[] = [];
    let start = 0;
    for (const c of picked) { parts.push(text.slice(start, c).trim()); start = c; }
    parts.push(text.slice(start).trim());
    const longest = Math.max(...parts.map((p) => p.length));
    if (longest < bestLong) { best = parts; bestLong = longest; }
    if (left === 0) return;
    for (let k = from; k < cuts.length; k++) choose(k + 1, left - 1, [...picked, cuts[k]]);
  };
  choose(0, n - 1, []);
  return best;
}

interface Label { lines: string[]; px: number; w: number; h: number }

/**
 * The biggest label that fits `room` px across in at most `most` lines (as few as it
 * needs), or null when it cannot be 17px or more. Then the weight is drawn blank: the
 * working beside it, in the same tint, says what is on that side.
 */
function stageLabel(text: string, room: number, most: number, cap = STAGE_MAX_PX): Label | null {
  let pick: { lines: string[]; px: number } | null = null;
  for (let n = 1; n <= most; n++) {
    const lines = breakLines(text, n);
    const longest = Math.max(1, ...lines.map((l) => l.length));
    const px = Math.min(cap, room / (longest * CH_EM + 0.9));
    if (px >= STAGE_MIN_PX && (!pick || px > pick.px + 2)) pick = { lines, px: Math.floor(px) };
    if (pick && pick.px >= 19) break;
    if (lines.length < n) break;
  }
  if (!pick) return null;
  const longest = Math.max(1, ...pick.lines.map((l) => l.length));
  return { lines: pick.lines, px: pick.px, w: longest * CH_EM * pick.px + pick.px * 0.9, h: pick.lines.length * pick.px * 1.15 + pick.px * 0.55 };
}

/** A weight with no label (see stageLabel). */
function blankLabel(panW: number): Label {
  return { lines: [], px: STAGE_MIN_PX, w: panW * 0.5, h: 30 };
}

export default function BalanceScale({ left, right, motion, motionKey, reducedMotion, box, tints }: Props) {
  const beamRef = useRef<SVGGElement>(null);
  const leftRef = useRef<SVGGElement>(null);
  const rightRef = useRef<SVGGElement>(null);
  const angle = useRef({ a: 0 });

  // The stage drawing's measurements, in px (one unit is one pixel).
  const g = box ? stageGeometry(box, left, right) : null;
  const geo = useRef({ pivot: PIVOT, arm: ARM });
  geo.current = g ? { pivot: g.pivot, arm: g.arm } : { pivot: PIVOT, arm: ARM };

  // Draw the beam at the current angle, with the pans hanging straight down from its ends.
  const draw = () => {
    const a = angle.current.a;
    const rad = (a * Math.PI) / 180;
    const { pivot, arm } = geo.current;
    beamRef.current?.setAttribute('transform', `rotate(${a} ${pivot.x} ${pivot.y})`);
    const dx = arm * (1 - Math.cos(rad));
    const dy = arm * Math.sin(rad);
    leftRef.current?.setAttribute('transform', `translate(${dx} ${-dy})`);
    rightRef.current?.setAttribute('transform', `translate(${-dx} ${dy})`);
  };

  useEffect(() => {
    const target = angle.current;
    let tween: gsap.core.Tween | null = null;
    if (motion.kind === 'settle') {
      if (!reducedMotion) {
        tween = gsap.to(target, {
          keyframes: { a: [target.a, 3.5, -2.5, 1.2, 0], easeEach: 'sine.inOut' },
          duration: 1.5, onUpdate: draw,
        });
      }
    } else if (motion.kind === 'tip') {
      const to = motion.drops === 'right' ? 13 : -13;
      tween = gsap.to(target, { a: to, duration: reducedMotion ? 0 : 0.8, ease: 'power2.out', onUpdate: draw });
    } else if (motion.kind === 'level') {
      tween = gsap.to(target, { a: 0, duration: reducedMotion ? 0 : 1.2, ease: 'elastic.out(1, 0.55)', onUpdate: draw });
    }
    return () => { tween?.kill(); };
    // Plays once per motionKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motionKey]);

  // Every render re-draws the beam at its angle (a new size moves the pivot).
  useEffect(draw);

  if (g) {
    const stagePan = (x: number, label: Label, fill: string, ref: React.RefObject<SVGGElement>) => {
      const rim = g.pivot.y + g.hang;
      const top = rim - label.h + label.px * 0.15;
      return (
        <g ref={ref}>
          <line x1={x} y1={g.pivot.y} x2={x - g.panW / 2 + 8} y2={rim} stroke="var(--color-ink-muted)" strokeWidth={2} />
          <line x1={x} y1={g.pivot.y} x2={x + g.panW / 2 - 8} y2={rim} stroke="var(--color-ink-muted)" strokeWidth={2} />
          <rect
            x={x - label.w / 2} y={top} width={label.w} height={label.h - label.px * 0.15} rx={Math.min(12, label.px * 0.45)}
            fill={fill} stroke="var(--color-ink)" strokeWidth={2}
          />
          <text textAnchor="middle" fontSize={label.px} fill="var(--color-ink)" className="font-display" fontWeight={600}>
            {label.lines.map((line, i) => (
              <tspan key={i} x={x} y={top + label.px * (0.25 + 1.15 * (i + 0.8))}>{line}</tspan>
            ))}
          </text>
          <path
            d={`M ${x - g.panW / 2} ${rim} Q ${x} ${rim + g.panW * 0.28} ${x + g.panW / 2} ${rim} Z`}
            fill="var(--color-card)" stroke="var(--color-ink)" strokeWidth={2.5} strokeLinejoin="round"
          />
        </g>
      );
    };
    const { pivot, arm } = g;
    return (
      <svg
        viewBox={`0 0 ${g.w} ${g.h}`}
        width={g.w}
        height={g.h}
        className="block mx-auto overflow-visible"
        role="img"
        aria-label={`A balance: ${left} on the left, ${right} on the right`}
      >
        <path
          d={`M ${pivot.x} ${pivot.y} L ${pivot.x - g.foot * 0.3} ${g.base} L ${pivot.x + g.foot * 0.3} ${g.base} Z`}
          fill="var(--color-soft)" stroke="var(--color-ink)" strokeWidth={2.5} strokeLinejoin="round"
        />
        <line x1={pivot.x - g.foot} y1={g.base + 1} x2={pivot.x + g.foot} y2={g.base + 1} stroke="var(--color-ink)" strokeWidth={3} strokeLinecap="round" />
        {stagePan(pivot.x - arm, g.left, tints?.left ?? 'var(--color-card)', leftRef)}
        {stagePan(pivot.x + arm, g.right, tints?.right ?? 'var(--color-card)', rightRef)}
        <g ref={beamRef}>
          <line x1={pivot.x - arm} y1={pivot.y} x2={pivot.x + arm} y2={pivot.y} stroke="var(--color-ink)" strokeWidth={6} strokeLinecap="round" />
        </g>
        <circle cx={pivot.x} cy={pivot.y} r={8} fill="var(--color-sparky)" stroke="var(--color-ink)" strokeWidth={2} />
      </svg>
    );
  }

  const pan = (x: number, text: string, ref: React.RefObject<SVGGElement>) => (
    <g ref={ref}>
      <line x1={x} y1={PIVOT.y} x2={x - PAN_W / 2 + 10} y2={PIVOT.y + HANG} stroke="var(--color-line)" strokeWidth={2} />
      <line x1={x} y1={PIVOT.y} x2={x + PAN_W / 2 - 10} y2={PIVOT.y + HANG} stroke="var(--color-line)" strokeWidth={2} />
      <path
        d={`M ${x - PAN_W / 2} ${PIVOT.y + HANG} Q ${x} ${PIVOT.y + HANG + 30} ${x + PAN_W / 2} ${PIVOT.y + HANG} Z`}
        fill="var(--color-card)" stroke="var(--color-ink-muted)" strokeWidth={2}
      />
      <text
        x={x} y={PIVOT.y + HANG - 8} textAnchor="middle" fontSize={labelSize(text)}
        fill="var(--color-ink)" className="font-display"
      >
        {text}
      </text>
    </g>
  );

  return (
    <svg viewBox={`0 0 ${W} 190`} className="w-full max-w-[22rem] mx-auto" role="img" aria-label={`A balance: ${left} on the left, ${right} on the right`}>
      <path d={`M ${PIVOT.x} ${PIVOT.y} L ${PIVOT.x - 26} 176 L ${PIVOT.x + 26} 176 Z`} fill="var(--color-soft)" stroke="var(--color-ink-muted)" strokeWidth={2} strokeLinejoin="round" />
      <line x1={PIVOT.x - 70} y1={177} x2={PIVOT.x + 70} y2={177} stroke="var(--color-ink-muted)" strokeWidth={3} strokeLinecap="round" />
      {pan(PIVOT.x - ARM, left, leftRef)}
      {pan(PIVOT.x + ARM, right, rightRef)}
      <g ref={beamRef}>
        <line x1={PIVOT.x - ARM} y1={PIVOT.y} x2={PIVOT.x + ARM} y2={PIVOT.y} stroke="var(--color-ink)" strokeWidth={5} strokeLinecap="round" />
      </g>
      <circle cx={PIVOT.x} cy={PIVOT.y} r={6} fill="var(--color-action)" />
    </svg>
  );
}

interface StageGeometry {
  w: number;
  h: number;
  pivot: { x: number; y: number };
  arm: number;
  hang: number;
  panW: number;
  base: number;
  foot: number;
  left: Label;
  right: Label;
}

/**
 * The stage drawing laid out in the room it has: as wide as it may be (up to 1.6 times
 * its height), with each side's weight tall enough for its label.
 */
function stageGeometry(box: { w: number; h: number }, left: string, right: string): StageGeometry {
  const w = Math.max(140, Math.min(box.w, box.h * 1.7, 560));
  const arm = w * 0.27;
  const panW = Math.min(w * 0.36, 190);
  // A label may be wider than its pan, but the two never meet and never leave the picture
  // by more than the card's padding (12px), even with the beam tipped.
  const room = Math.min(arm * 2 - 14, w - 2 * arm + 12);
  const tipRoom = arm * Math.sin((13 * Math.PI) / 180);
  const top = 12 + tipRoom;
  const pivotY = top + 8;
  const bowl = panW * 0.28;
  const lay = (most: number, cap = STAGE_MAX_PX): StageGeometry => {
    const L = (most > 0 && stageLabel(left, room, most, cap)) || blankLabel(panW);
    const R = (most > 0 && stageLabel(right, room, most, cap)) || blankLabel(panW);
    // Strings long enough for the labels; longer (and a taller stand) when the room is tall.
    const hang = Math.max(Math.max(L.h, R.h) + 16, Math.min(w * 0.42, box.h * 0.3));
    const rim = pivotY + hang;
    const least = rim + bowl * 0.6 + tipRoom;
    const base = Math.max(least, pivotY + Math.min(w * 0.8, box.h - pivotY - 10));
    return { w, h: base + 8, pivot: { x: w / 2, y: pivotY }, arm, hang, panW, base, foot: Math.min(w * 0.22, 90), left: L, right: R };
  };
  // The biggest labels the height allows, in as many lines as needed; with no room for a
  // label at 17px, blank weights.
  for (const cap of [STAGE_MAX_PX, 26, 22, 19, STAGE_MIN_PX]) {
    for (const most of [3, 2, 1]) {
      const g = lay(most, cap);
      if (g.h <= box.h) return g;
    }
  }
  return lay(0);
}
