'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { logError } from '@/lib/logger';

interface PreviewQ {
  id: string; questionText: string;
  option1: string; option2: string; option3: string; option4: string;
}
const OPT_KEYS = ['A', 'B', 'C', 'D'] as const;

export default function HeroDemo() {
  const [q, setQ]               = useState<PreviewQ | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [correctAnswer, setCorrectAnswer] = useState<string | null>(null);
  const [showCta, setShowCta]   = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    fetch('/api/questions/preview')
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then(d => { if (d.questions?.[0]) setQ(d.questions[0]); })
      .catch((err) => logError('[fetch]', err));
  }, []);

  if (!q) return (
    <div className="bg-card border-2 border-ink rounded-card p-5 space-y-3 animate-pulse shadow-hard-lg">
      <div className="h-3 bg-soft rounded w-1/2" />
      <div className="h-4 bg-soft rounded w-full" />
      <div className="h-4 bg-soft rounded w-4/5" />
      {[0,1,2,3].map(i => <div key={i} className="h-11 bg-soft rounded-control" />)}
    </div>
  );

  // q is guaranteed non-null after the early return above
  const question = q as PreviewQ;
  const opts = [question.option1, question.option2, question.option3, question.option4];
  const answered = correctAnswer !== null;
  const isCorrect = selected === correctAnswer;

  async function handleSelect(key: string) {
    if (answered || checking) return;
    setSelected(key);
    setChecking(true);
    try {
      const res = await fetch('/api/questions/preview/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questionId: question.id, selected: key }),
      });
      if (res.ok) {
        const data = await res.json();
        setCorrectAnswer(data.correctAnswer);
      } else {
        // Fallback: treat as answered to avoid stuck state
        setCorrectAnswer(key);
      }
    } catch {
      setCorrectAnswer(key);
    } finally {
      setChecking(false);
      setTimeout(() => setShowCta(true), 800);
    }
  }

  return (
    <div className="relative mt-6 lg:mt-0">
      {answered && (
        <>
          {isCorrect && (
            <div className="absolute -top-3 right-3 bg-success text-white text-caption font-extrabold px-3 py-1.5 rounded-full border-2 border-ink z-10 animate-pop-in whitespace-nowrap">
              ✓ Correct!
            </div>
          )}
          <div className="absolute -bottom-3 left-3 bg-star text-ink text-caption font-extrabold px-3 py-1.5 rounded-full border-2 border-ink z-10 animate-pop-in whitespace-nowrap">
            <span aria-hidden="true">⭐ </span>+20 XP
          </div>
        </>
      )}
      <div className="bg-card border-2 border-ink rounded-card p-5 shadow-hard-lg">
        <div className="flex items-center justify-between mb-3">
          <span className="ui-chip">Real IPM question</span>
          {!answered && (
            <span className="text-caption font-bold text-ink-muted">Tap to answer</span>
          )}
        </div>
        <p className="text-ink text-label font-semibold leading-relaxed mb-4">{question.questionText}</p>
        <div className="space-y-2">
          {opts.map((opt, i) => {
            const key     = OPT_KEYS[i];
            const correct = key === correctAnswer;
            const isSelected = key === selected;
            return (
              <button
                key={key}
                onClick={() => handleSelect(key)}
                disabled={answered || checking}
                className={`flex items-center gap-3 border-2 rounded-control px-3 py-2.5 w-full text-left transition-colors duration-300 min-h-[48px] ${
                  !answered
                    ? 'border-line bg-card text-ink hover:border-ink cursor-pointer active:scale-[0.98]'
                    : correct
                      ? 'border-success bg-success-soft text-ink'
                      : isSelected && !correct
                        ? 'border-retry bg-retry-soft text-ink'
                        : 'border-line text-ink opacity-40'
                }`}
              >
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-caption font-bold shrink-0 ${
                  answered && correct ? 'bg-success text-white'
                  : answered && isSelected && !correct ? 'bg-retry text-white'
                  : 'bg-soft text-ink'
                }`}>
                  {answered && correct ? '✓' : answered && isSelected && !correct ? '✗' : key}
                </span>
                <span className="text-label">{opt}</span>
              </button>
            );
          })}
        </div>
        {answered && (
          <div className={`mt-3 flex items-center gap-2 border-2 rounded-control px-3 py-2 animate-fade-in ${
            isCorrect ? 'bg-success-soft border-success' : 'bg-retry-soft border-retry'
          }`}>
            <span className={`text-label font-extrabold ${isCorrect ? 'text-success' : 'text-retry'}`}>
              {isCorrect ? 'Excellent thinking!' : 'Good try! The answer is shown in green above.'}
            </span>
          </div>
        )}
        {showCta && (
          <Link
            href="/start"
            className="mt-3 flex items-center justify-center min-h-[48px] w-full text-center bg-action text-white font-extrabold py-3 rounded-control border-2 border-ink shadow-hard-sm transition-colors hover:bg-action-dark animate-fade-in text-label"
          >
            Try more questions, free
          </Link>
        )}
      </div>
    </div>
  );
}
