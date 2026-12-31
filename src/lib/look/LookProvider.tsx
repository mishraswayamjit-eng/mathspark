'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { DEFAULT_LOOK, LOOK_NAMES, isLook, type Look } from './looks';

// The look on the client. The server decides the look (getLook() in ./server.ts)
// and hands it to <LookProvider> in the root layout; client components read it
// with useLook(). Nothing on the client reads the cookie (it is HttpOnly).
//
//   const { look, setLook, chooserOn } = useLook();
//   await setLook('world');   // true when the server kept the choice
//
// setLook switches at once with no reload: it sets data-look on <html> and
// re-renders everything that reads the look (the app shell's own data-look),
// with a 200ms cross-fade where the browser supports view transitions and none
// under reduced motion. Then it asks POST /api/look to keep the choice; if the
// server refuses, the look goes back. The change is announced in a polite live
// region for screen readers.

export interface LookContextValue {
  /** The look to draw here. */
  look: Look;
  /** Whether LOOK_CHOOSER is on (decided on the server). Off: the look is always Notebook. */
  chooserOn: boolean;
  /** True inside <NotebookOnly> (grown-up pages, mock tests): the look here never follows the child's choice. */
  forced: boolean;
  /**
   * Whether this device holds a look the child chose (hasChosenLook() on the server,
   * then true after a choice the server kept). False while LOOK_CHOOSER is off.
   * The chooser uses it so nothing is pre-selected until a child has picked.
   */
  chosen: boolean;
  /** Choose a look for this device. Resolves true when the server kept it, false otherwise. */
  setLook: (look: Look) => Promise<boolean>;
}

const OFF: LookContextValue = {
  look: DEFAULT_LOOK,
  chooserOn: false,
  forced: false,
  chosen: false,
  setLook: () => Promise.resolve(false),
};

const LookContext = createContext<LookContextValue>(OFF);

/** The current look and a way to change it. Outside a provider: Notebook, chooser off. */
export function useLook(): LookContextValue {
  return useContext(LookContext);
}

/** What a screen reader hears after a change. Same words in every look. */
export function lookAnnouncement(look: Look): string {
  return `Your look is now ${LOOK_NAMES[look]}.`;
}

interface ViewTransitionLike {
  ready: Promise<void>;
}
type DocumentWithViewTransition = Document & {
  startViewTransition?: (update: () => void) => ViewTransitionLike;
};

const FADE_MS = 200;

/** Runs `update` (which must change the DOM synchronously) inside a 200ms cross-fade when allowed. */
function withCrossFade(update: () => void): void {
  const doc = document as DocumentWithViewTransition;
  const reduce =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || typeof doc.startViewTransition !== 'function') {
    update();
    return;
  }
  const transition = doc.startViewTransition(update);
  transition.ready
    .then(() => {
      // The browser's own cross-fade is 250ms; these script animations sit above
      // it and set the length to 200ms without a stylesheet rule.
      const root = document.documentElement;
      const timing = { duration: FADE_MS, easing: 'ease-in-out' };
      root.animate({ opacity: [1, 0] }, { ...timing, pseudoElement: '::view-transition-old(root)' });
      root.animate({ opacity: [0, 1] }, { ...timing, pseudoElement: '::view-transition-new(root)' });
    })
    .catch(() => {
      // Skipped transition (e.g. the tab is hidden): the look has still changed.
    });
}

export interface LookProviderProps {
  /** The look the server drew (getLook()). */
  initialLook: Look;
  /** isLookChooserOn() on the server. */
  chooserOn: boolean;
  /** hasChosenLook() on the server: this device already holds a chosen look. */
  chosen?: boolean;
  children: ReactNode;
}

export function LookProvider({ initialLook, chooserOn, chosen: chosenAtStart = false, children }: LookProviderProps) {
  const [look, setLookState] = useState<Look>(chooserOn ? initialLook : DEFAULT_LOOK);
  const [chosen, setChosen] = useState(chooserOn && chosenAtStart);
  const [message, setMessage] = useState('');
  const shown = useRef<Look>(look);
  const kept = useRef<Look>(look); // the look the server last confirmed
  const latest = useRef(0);

  const show = useCallback((next: Look, fade: boolean) => {
    if (shown.current === next) return;
    shown.current = next;
    const update = () => {
      document.documentElement.setAttribute('data-look', next);
      flushSync(() => setLookState(next));
    };
    if (fade) withCrossFade(update);
    else update();
  }, []);

  const setLook = useCallback(
    async (next: Look): Promise<boolean> => {
      if (!chooserOn || !isLook(next)) return false;
      const ticket = ++latest.current;
      show(next, true);
      let ok = false;
      try {
        const res = await fetch('/api/look', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ look: next }),
          cache: 'no-store',
        });
        ok = res.ok;
      } catch {
        ok = false; // offline: the look goes back below
      }
      if (ok) {
        kept.current = next;
        setChosen(true);
      }
      // Only the latest tap decides what stays on screen.
      if (ticket !== latest.current) return ok;
      if (ok) {
        setMessage(lookAnnouncement(next));
      } else {
        show(kept.current, false);
      }
      return ok;
    },
    [chooserOn, show],
  );

  const value = useMemo<LookContextValue>(
    () => ({ look, chooserOn, forced: false, chosen, setLook }),
    [look, chooserOn, chosen, setLook],
  );

  return (
    <LookContext.Provider value={value}>
      {children}
      {chooserOn ? (
        <div role="status" aria-live="polite" className="sr-only">
          {message}
        </div>
      ) : null}
    </LookContext.Provider>
  );
}

/**
 * Keeps everything inside in the Notebook look whatever the child chose: for
 * grown-up pages (parent area, pricing, grown-up sign-in) and calm screens.
 * Use it in a route group's layout: `return <NotebookOnly>{children}</NotebookOnly>;`
 *
 * It wraps the children in `<div data-look="notebook" class="contents">` (no box,
 * so layout is untouched; CSS variables still inherit through it) and tells
 * useLook() below it that the look is Notebook. With LOOK_CHOOSER off it renders
 * the children alone, so the markup is exactly as before.
 *
 * Limit: it covers its own children. The <html>/<body> background and the app
 * shell around it still follow the child's look, so a forced page should paint
 * its own full-height paper (the parent frame and pricing already do:
 * `min-h-screen bg-paper`).
 */
export function NotebookOnly({ children }: { children: ReactNode }) {
  const outer = useContext(LookContext);
  const value = useMemo<LookContextValue>(() => ({ ...outer, look: 'notebook', forced: true }), [outer]);
  if (!outer.chooserOn) return <>{children}</>;
  return (
    <LookContext.Provider value={value}>
      <div data-look="notebook" className="contents">
        {children}
      </div>
    </LookContext.Provider>
  );
}
