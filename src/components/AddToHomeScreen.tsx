'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { isBottomNavHidden } from '@/lib/navVisibility';
import Sparky from '@/components/Sparky';
import Note from '@/components/ui/Note';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';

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

  return <InstallNote isIOS={isIOS} onInstall={install} onDismiss={dismiss} />;
}

export interface InstallNoteProps {
  /** iPhone and iPad: the "Tap Share" line and no Install button. */
  isIOS: boolean;
  onInstall?: () => void;
  onDismiss?: () => void;
}

/**
 * A sticky note above the phone tabs (centred on the content beside the rail
 * or sidebar on wider screens): the app mark (Sparky on his dark tile, as on
 * the home screen icon: the navigation's `night`, ink in Notebook), one line,
 * Install, and a close button. `data-sticky-bar`
 * lifts the floating Sparky button above it (see SparkyWidget).
 * The note alone (no visit counting), so the story page can show it.
 */
export function InstallNote({ isIOS, onInstall, onDismiss }: InstallNoteProps) {
  return (
    <div data-sticky-bar="" className="fixed bottom-[calc(max(var(--shell-bottom,0px),env(safe-area-inset-bottom,0px))_+_16px)] left-[calc(50%_+_var(--shell-left,0px)_/_2)] -translate-x-1/2 z-50 w-[calc(100%_-_var(--shell-left,0px)_-_2rem)] max-w-[560px]">
      <Note as="aside" aria-label="Install MathSpark" className="shadow-hard-sm">
        <div className="flex items-center gap-3">
          <span className="w-12 h-12 shrink-0 rounded-tile bg-night border-outline border-line-strong grid place-items-center [--sparky-line:white]" aria-hidden="true">
            <Sparky mood="hello" size={40} />
          </span>
          <p className="flex-1 min-w-0 text-label">
            {isIOS ? 'Tap Share, then Add to Home Screen' : 'Install MathSpark for quick access!'}
          </p>
          {!isIOS && (
            <Button onClick={onInstall} className="shrink-0 px-4">
              Install
            </Button>
          )}
          <IconButton label="Dismiss" icon="close" onClick={onDismiss} />
        </div>
      </Note>
    </div>
  );
}
