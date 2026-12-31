'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/Icon';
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
        className="inline-flex items-center gap-1 min-h-[48px] px-3 rounded-control text-ink text-label font-extrabold hover:bg-soft transition-colors"
      >
        Sign in
        <Icon name="chevron-down" size={18} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          id="sign-in-choices"
          className="fixed left-4 right-4 top-[72px] tab:absolute tab:left-auto tab:right-0 tab:top-full tab:mt-2 tab:w-72 bg-card border-outline border-line-strong rounded-card shadow-pop p-2 space-y-1 z-50 animate-fade-in"
        >
          {SIGN_IN_CHOICES.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="flex items-center gap-3 min-h-[56px] px-3 rounded-control text-ink hover:bg-soft transition-colors"
            >
              <span className="w-11 h-11 shrink-0 rounded-tile bg-soft border-2 border-line-strong grid place-items-center" aria-hidden="true">
                <Icon name={c.icon} size={28} tone={c.icon === 'child' ? 'sparky' : 'action'} />
              </span>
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
