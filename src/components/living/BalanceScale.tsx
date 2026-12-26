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

export default function BalanceScale({ left, right, motion, motionKey, reducedMotion }: Props) {
  const beamRef = useRef<SVGGElement>(null);
  const leftRef = useRef<SVGGElement>(null);
  const rightRef = useRef<SVGGElement>(null);
  const angle = useRef({ a: 0 });

  // Draw the beam at the current angle, with the pans hanging straight down from its ends.
  const draw = () => {
    const a = angle.current.a;
    const rad = (a * Math.PI) / 180;
    beamRef.current?.setAttribute('transform', `rotate(${a} ${PIVOT.x} ${PIVOT.y})`);
    const dx = ARM * (1 - Math.cos(rad));
    const dy = ARM * Math.sin(rad);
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

  useEffect(draw, []);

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
