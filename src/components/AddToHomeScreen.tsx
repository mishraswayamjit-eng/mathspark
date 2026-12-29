'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { isBottomNavHidden } from '@/lib/navVisibility';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Screens where the install tip would get in the way: wherever the app chrome
 * is hidden (onboarding, sign-in, active tests and papers, flashcard sessions),
 * a practice session, and everything else under /practice/ and /test/ (daily
 * challenge, skill drills, test runs).
 */
function isBusyScreen(pathname: string): boolean {
  return (
    isBottomNavHidden(pathname) ||
    pathname.indexOf('/practice/') === 0 ||
    pathname.indexOf('/test/') === 0
  );
}

export default function AddToHomeScreen() {
  const pathname = usePathname() ?? '';
  const [show,   setShow]   = useState(false);
  const [isIOS,  setIsIOS]  = useState(false);
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (localStorage.getItem('mathspark_a2hs_dismissed')) return;
    if (window.matchMedia('(display-mode: standalone)').matches) return;

    const count = parseInt(localStorage.getItem('mathspark_visit_count') ?? '0') + 1;
    localStorage.setItem('mathspark_visit_count', String(count));
    if (count < 3) return;

    const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIsIOS(iOS);
    if (iOS) { setShow(true); return; }

    const handler = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      setPrompt(e);
      setShow(true);
    };
    window.addEventListener('beforeinstallprompt', handler as EventListener);
    return () => window.removeEventListener('beforeinstallprompt', handler as EventListener);
  }, []);

  // Kept ready, but only shown once the child is on a calm screen.
  if (!show || isBusyScreen(pathname)) return null;

  function dismiss() {
    localStorage.setItem('mathspark_a2hs_dismissed', 'true');
    setShow(false);
  }

  function install() {
    prompt?.prompt();
    dismiss();
  }

  return (
    <div className="fixed bottom-[calc(max(var(--shell-bottom,0px),env(safe-area-inset-bottom,0px))_+_16px)] left-[calc(50%_+_var(--shell-left,0px)_/_2)] -translate-x-1/2 z-50 w-[calc(100%_-_var(--shell-left,0px)_-_2rem)] max-w-lg">
      <div className="bg-ink rounded-card border-2 border-white px-4 py-2 flex items-center gap-3">
        <span className="text-2xl" aria-hidden="true">🧮</span>
        <p className="flex-1 text-white text-caption font-bold">
          {isIOS
            ? <>Tap Share, then Add to Home Screen <span aria-hidden="true">📱</span></>
            : <>Install MathSpark for quick access! <span aria-hidden="true">📱</span></>}
        </p>
        {!isIOS && (
          <button
            type="button"
            onClick={install}
            className="min-h-[48px] bg-action text-white border-2 border-white text-label font-extrabold rounded-full px-4"
          >
            Install
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          className="min-h-[48px] min-w-[48px] flex items-center justify-center text-white/70 text-title leading-none"
          aria-label="Dismiss"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </div>
  );
}
