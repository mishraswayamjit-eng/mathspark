'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { XpGainProps } from '@/components/practice/dressSlots';
import { prefersReducedMotion } from './questContext';
import { SparkMark } from './QuestArt';

// The XP the server credited for an answer, as a few sparks flying from the gold stone
// into the satchel at the top (the page shows this part only when the server said XP
// was awarded, exactly when Notebook shows its +XP float). The satchel's own number is
// the real total; the sparks only carry the eye there.
//
// Under reduced motion, or when the stone or satchel cannot be found, nothing is drawn:
// the satchel's number and the "+N XP" on the answer say it. Transform and opacity only,
// through the Web Animations API, gone in under a second; it never blocks a tap
// (pointer-events: none).

const MAX_SPARKS = 6;

interface Flight {
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export default function SparkFlight({ amount }: XpGainProps) {
  const [flight, setFlight] = useState<Flight | null>(null);
  const sparks = useRef<Array<HTMLSpanElement | null>>([]);

  // Where to fly from and to, measured once when the XP arrives.
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    const stone = document.querySelector('[data-quest-stones] [data-stone-state="gold"]');
    const satchel = document.querySelector('[data-quest-xp]');
    if (!stone || !satchel) return;
    const a = stone.getBoundingClientRect();
    const b = satchel.getBoundingClientRect();
    setFlight({
      from: { x: a.left + a.width / 2, y: a.top + a.height / 2 },
      to: { x: b.left + 22, y: b.top + b.height / 2 },
    });
  }, []);

  // Fly (a guard again: the setting can change between the two effects).
  useLayoutEffect(() => {
    if (!flight || prefersReducedMotion()) return;
    const dx = flight.to.x - flight.from.x;
    const dy = flight.to.y - flight.from.y;
    const running: Animation[] = [];
    sparks.current.forEach((el, i) => {
      if (!el || typeof el.animate !== 'function') return;
      const spread = (i - (MAX_SPARKS - 1) / 2) * 14;
      running.push(
        el.animate(
          [
            { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
            { transform: `translate(calc(-50% + ${spread}px), calc(-50% - 36px)) scale(1)`, opacity: 1, offset: 0.3 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.5)`, opacity: 0.2 },
          ],
          { duration: 800, delay: i * 45, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'both' },
        ),
      );
    });
    return () => running.forEach((a) => a.cancel());
  }, [flight]);

  if (!flight || amount <= 0) return null;
  const count = Math.max(3, Math.min(MAX_SPARKS, Math.round(amount / 2)));
  return (
    <div className="fixed inset-0 pointer-events-none z-50" aria-hidden="true" data-quest-sparks="">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          ref={(el) => { sparks.current[i] = el; }}
          className="absolute block opacity-0"
          style={{ left: flight.from.x, top: flight.from.y }}
        >
          <SparkMark size={22} />
        </span>
      ))}
    </div>
  );
}
