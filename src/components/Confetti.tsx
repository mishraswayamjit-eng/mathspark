'use client';

import { useEffect, useRef, useState } from 'react';

// Design-token colours (src/app/tokens.css), used as inline backgrounds.
const COLORS = [
  'var(--color-success)',
  'var(--color-action)',
  'var(--color-topic-parts)',
  'var(--color-retry)',
  'var(--color-star)',
  'var(--color-topic-algebra)',
];

interface Particle {
  id: number;
  x: number;
  size: number;
  delay: number;
  color: string;
  borderRadius: string;
  duration: number;
}

const VARIANT_CONFIG = {
  // A short burst (design/DESIGN.md, Motion): every piece has landed within 600ms.
  full: { count: 30, minSize: 6, maxSize: 12, duration: 600, baseDur: 0.4, durRange: 0.1, delayRange: 0.1 },
  mini: { count: 12, minSize: 4, maxSize: 8,  duration: 500, baseDur: 0.35, durRange: 0.05, delayRange: 0.1 },
} as const;

function makeParticles(variant: 'full' | 'mini'): Particle[] {
  const cfg = VARIANT_CONFIG[variant];
  return Array.from({ length: cfg.count }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    size: cfg.minSize + Math.random() * (cfg.maxSize - cfg.minSize),
    delay: Math.random() * cfg.delayRange,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    borderRadius: ['50%', '0%', '4px'][Math.floor(Math.random() * 3)],
    duration: cfg.baseDur + Math.random() * cfg.durRange,
  }));
}

interface ConfettiProps {
  variant?: 'full' | 'mini';
  onDone?: () => void;
}

export default function Confetti({ variant = 'full', onDone }: ConfettiProps) {
  const cfg = VARIANT_CONFIG[variant];
  const [particles] = useState(() => makeParticles(variant));
  const [visible, setVisible] = useState(true);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const t = setTimeout(() => {
      setVisible(false);
      onDoneRef.current?.();
    }, cfg.duration);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 pointer-events-none z-50 overflow-hidden"
      aria-hidden="true"
    >
      {particles.map((p) => (
        <div
          key={p.id}
          style={{
            position: 'absolute',
            left: `${p.x}%`,
            top: '-20px',
            width:  p.size,
            height: p.size,
            background: p.color,
            borderRadius: p.borderRadius,
            animation: `confetti-fall ${p.duration}s ease-in ${p.delay}s forwards`,
          }}
        />
      ))}
    </div>
  );
}
