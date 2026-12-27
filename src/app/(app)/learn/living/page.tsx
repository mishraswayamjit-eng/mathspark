'use client';

import { useState } from 'react';
import Link from 'next/link';
import Sparky from '@/components/Sparky';
import TeachPlayer from '@/components/teach/TeachPlayer';
import { LIVING_SHOWCASE } from '@/lib/living/showcase';

/**
 * Living Maths: Grade 5 equations where the working flows down the page and
 * every step moves while Sparky explains it. Each one is the "Explain it to me"
 * lesson of a real question (the same route and checks as in practice).
 * Nothing here is scored or saved.
 */
export default function LivingMathsPage() {
  const [open, setOpen] = useState<string | null>(null);
  const item = LIVING_SHOWCASE.find((s) => s.questionId === open);

  return (
    <div className="min-h-screen bg-paper pb-24">
      <div className="sticky top-0 z-40 bg-ink px-4 py-4 flex items-center gap-3">
        {item ? (
          <button
            type="button"
            onClick={() => setOpen(null)}
            className="text-white/70 hover:text-white text-lg font-bold min-h-[48px] min-w-[48px] flex items-center justify-center"
            aria-label="Back to the list"
          >
            &larr;
          </button>
        ) : (
          <Link href="/learn" className="text-white/70 hover:text-white text-lg font-bold min-h-[48px] min-w-[48px] flex items-center justify-center" aria-label="Back">
            &larr;
          </Link>
        )}
        <h1 className="text-white text-title">Living Maths</h1>
      </div>

      <div className="max-w-lg mx-auto px-4 pt-5">
        {item ? (
          <TeachPlayer
            key={item.questionId}
            questionId={item.questionId}
            onClose={() => setOpen(null)}
            closeLabel="Pick another"
          />
        ) : (
          <>
            <div className="bg-white rounded-card px-4 py-3 border-2 border-line mb-5 flex items-start gap-3">
              <Sparky mood="happy" size={36} />
              <div>
                <p className="text-sm font-bold text-ink">Watch the maths move.</p>
                <p className="text-xs text-ink-muted mt-0.5">
                  Sparky solves an equation one move at a time, down the page, and then checks the answer. Turn the sound on.
                </p>
              </div>
            </div>

            <h2 className="font-display text-heading text-ink mb-3">
              Equations <span className="text-label text-ink-muted">· Grade 5</span>
            </h2>

            <ol className="space-y-3">
              {LIVING_SHOWCASE.map((s) => (
                <li key={s.questionId}>
                  <button
                    type="button"
                    onClick={() => setOpen(s.questionId)}
                    className="w-full text-left bg-white rounded-card border-2 border-line px-4 py-3 min-h-[76px] active:scale-[0.98] transition-transform hover:border-ink"
                  >
                    <p className="font-display text-[20px] text-ink leading-tight">{s.equation}</p>
                    <p className="text-[14px] font-bold text-ink mt-1">{s.title}</p>
                    <p className="text-[13px] font-semibold text-ink-muted">{s.sub}</p>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}
