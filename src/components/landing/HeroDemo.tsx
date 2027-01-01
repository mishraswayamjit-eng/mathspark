'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { logError } from '@/lib/logger';
import Icon from '@/components/ui/Icon';
import { buttonClass } from '@/components/ui/Button';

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
    <div className="bg-card border-outline border-line-strong rounded-card p-5 space-y-3 motion-safe:animate-pulse shadow-pop" role="status" aria-label="Getting a question ready">
      <div className="h-3 bg-soft rounded w-1/2" />
      <div className="h-4 bg-soft rounded w-full" />
      <div className="h-4 bg-soft rounded w-4/5" />
      {[0,1,2,3].map(i => <div key={i} className="h-12 bg-soft rounded-control" />)}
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
    <div className="relative">
      {answered && (
        <>
          {isCorrect && (
            <div className="absolute -top-4 right-3 inline-flex items-center gap-1 bg-success text-white text-caption font-extrabold px-3 py-1.5 rounded-full border-2 border-[color:var(--fill-outline)] z-10 motion-safe:animate-pop-in whitespace-nowrap">
              <Icon name="check" size={16} tone="none" /> Correct!
            </div>
          )}
          <div className="absolute -bottom-4 left-3 inline-flex items-center gap-1 bg-star text-ink text-caption font-extrabold px-3 py-1.5 rounded-full border-2 border-[color:var(--fill-outline)] z-10 motion-safe:animate-pop-in whitespace-nowrap">
            <Icon name="star" size={16} tone="none" />+20 XP
          </div>
        </>
      )}
      <div className="tape bg-card border-outline border-line-strong rounded-card p-5 tab:p-6 shadow-pop">
        <div className="flex items-center justify-between gap-3 mb-3">
          <span className="ui-chip">IPM-style practice question</span>
          {!answered && (
            <span className="text-caption font-bold text-ink-muted">Tap to answer</span>
          )}
        </div>
        <p className="text-ink text-body tab:text-question font-semibold leading-relaxed mb-4">{question.questionText}</p>
        <div className="grid gap-2.5">
          {opts.map((opt, i) => {
            const key     = OPT_KEYS[i];
            const correct = key === correctAnswer;
            const isSelected = key === selected;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelect(key)}
                disabled={answered || checking}
                className={`flex items-center gap-3 border-2 rounded-control px-3 py-2.5 w-full text-left transition-[background-color,border-color,box-shadow,transform] duration-200 min-h-[52px] ${
                  !answered
                    ? 'border-line-strong bg-card text-ink shadow-hard-xs hover:bg-action-soft cursor-pointer active:translate-y-0.5 active:shadow-none'
                    : correct
                      ? 'border-success bg-success-soft text-ink'
                      : isSelected && !correct
                        ? 'border-retry bg-retry-soft text-ink'
                        : 'border-line bg-card text-ink-muted'
                }`}
              >
                <span className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-label font-extrabold shrink-0 ${
                  answered && correct ? 'bg-success border-success text-white'
                  : answered && isSelected && !correct ? 'bg-retry border-retry text-white'
                  : 'bg-soft border-line-strong text-ink'
                }`}>
                  {answered && correct
                    ? <Icon name="check" size={18} tone="none" title="Right answer" />
                    : answered && isSelected && !correct
                      ? <Icon name="close" size={16} tone="none" title="Your answer" />
                      : key}
                </span>
                <span className="text-body">{opt}</span>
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
            className={buttonClass({ full: true, className: 'mt-3 animate-fade-in' })}
          >
            Try more questions, free
          </Link>
        )}
      </div>
    </div>
  );
}
