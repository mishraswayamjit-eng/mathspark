'use client';

import { useState, useEffect, useRef } from 'react';

function useInView(threshold = 0.12) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setInView(true); obs.disconnect(); } },
      { threshold },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}

function useCountUp(target: number, inView: boolean, duration = 1600) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (target === 0) { setCount(0); return; }
    let start: number | null = null;
    const raf = (ts: number) => {
      if (!start) start = ts;
      const p     = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setCount(Math.floor(eased * target));
      if (p < 1) requestAnimationFrame(raf); else setCount(target);
    };
    requestAnimationFrame(raf);
  }, [inView, target, duration]);
  return count;
}

function StatCard({ prefix = '', target, suffix = '', label, color, inView }: {
  prefix?: string; target: number; suffix?: string; label: string; color: string; inView: boolean;
}) {
  const count = useCountUp(target, inView);
  return (
    <div className="text-center py-5 px-2 overflow-hidden">
      <div className={`font-display text-heading tab:text-display lap:text-stage ${color} tabular-nums leading-none truncate`}>
        {prefix}{target === 0 ? '0' : count.toLocaleString('en-IN')}{suffix}
      </div>
      <div className="text-ink-muted text-caption tab:text-label mt-1.5 leading-tight">{label}</div>
    </div>
  );
}

export default function StatsBar() {
  const [ref, inView] = useInView(0.25);
  return (
    <section className="py-8 px-4 tab:px-8">
      <div className="max-w-[960px] mx-auto">
        <div ref={ref} className="grid grid-cols-2 tab:grid-cols-4 bg-card border-2 border-line-strong rounded-card shadow-hard [&>*]:border-line [&>*:nth-child(odd)]:border-r-2 [&>*:nth-child(-n+2)]:border-b-2 tab:[&>*]:border-b-0 tab:[&>*]:border-r-2 tab:[&>*:last-child]:border-r-0">
          <StatCard target={100000} suffix="+" label="Richly Researched Questions" color="text-ink" inView={inView} />
          <StatCard target={4}      suffix=" Yrs" label="of Real IPM Papers"       color="text-ink"  inView={inView} />
          <StatCard target={0}                    label="Hallucinated Answers"      color="text-ink"  inView={inView} />
          <StatCard target={2}      suffix="×"    label="Faster Learning (cited)"   color="text-ink" inView={inView} />
        </div>
        <p className="text-center text-ink-muted text-caption mt-3 italic">
          Muralidharan, Singh &amp; Ganimian — American Economic Review, 2019
        </p>
      </div>
    </section>
  );
}
