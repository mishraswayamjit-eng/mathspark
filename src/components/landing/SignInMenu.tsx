'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { SIGN_IN_CHOICES } from './signInChoices';

// "Sign in" in the marketing header. It opens two clear choices, so a child
// never has to hunt for their own way in.

export default function SignInMenu() {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (wrap.current && e.target instanceof Node && !wrap.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="sign-in-choices"
        className="min-h-[48px] px-3 rounded-control text-white text-label font-extrabold hover:bg-white/10 transition-colors"
      >
        Sign in
      </button>
      {open && (
        <div
          id="sign-in-choices"
          className="absolute right-0 top-full mt-2 w-64 bg-card border-2 border-ink rounded-card shadow-hard-lg p-2 space-y-1 z-50 animate-fade-in"
        >
          {SIGN_IN_CHOICES.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="flex items-center gap-3 min-h-[56px] px-3 rounded-control text-ink hover:bg-soft transition-colors"
            >
              <span className="text-heading" aria-hidden="true">{c.emoji}</span>
              <span>
                <span className="block text-body font-extrabold">{c.label}</span>
                <span className="block text-caption text-ink-muted">{c.line}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
