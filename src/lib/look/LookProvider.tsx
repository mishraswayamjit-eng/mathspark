'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { usePathname } from 'next/navigation';
import { DEFAULT_LOOK, LOOK_NAMES, isLook, type Look } from './looks';
import { browserDevice, createLookKeeper, type LookKeeper } from './keep';
import { appLook } from './switch';

// The look on the client. The server decides the look (getLook() in ./server.ts)
// and hands it to <LookProvider> in the app's layout (src/components/shell/AppLook.tsx,
// used by src/app/(app)/layout.tsx); client components read it with useLook(). Nothing
// on the client reads the cookie. Outside the app (the front door, pricing, the root
// not-found page) there is no provider: useLook() says Notebook, chooser off.
//
// Inside the app the device's look is drawn only for a signed-in child (owner rule,
// 1 Jan 2027; appLook() in ./switch.ts). Before signing in (/start, /student/login,
// /auth/*) the app is Notebook. The provider starts from the server's answer (`signedIn`)
// and follows sign-in and sign-out on the client through useLookSignIn() (the app shell's
// LookFollowsChild); picking a look counts as signed in (sign-up's last step).
//
//   const { look, setLook, chooserOn } = useLook();
//   await setLook('world');   // true when the choice holds on this device
//
// setLook switches at once with no reload: it sets data-look on <html> and
// re-renders everything that reads the look (the app shell's own data-look),
// with a 200ms cross-fade where the browser supports view transitions and none
// under reduced motion. In the same tap it keeps the choice on this device (the
// `ms_look` cookie, written by the page, see ./keep.ts), so a reload, another
// page or a closed tab straight after still comes back in the picked look, and
// sends POST /api/look with keepalive. If the server refuses, the look goes back;
// with no answer at all (offline) the choice stays and the save is re-sent
// quietly on the next load. The change is announced in a polite live region.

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
  /**
   * Choose a look for this device. It is kept here at once; resolves true when it holds
   * (the server kept it, or there was no answer and it is re-sent on the next load),
   * false when the server refused it (the look has gone back) or choosing is off.
   */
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

/** Tells the provider whether a child is signed in now. Outside a provider: does nothing. */
const LookSignInContext = createContext<(signedIn: boolean) => void>(() => undefined);

/**
 * For the app shell only (src/components/shell/LookFollowsChild.tsx): report a sign-in or
 * sign-out that happened without a full page load, so the look follows it.
 */
export function useLookSignIn(): (signedIn: boolean) => void {
  return useContext(LookSignInContext);
}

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

// useLayoutEffect in the browser (runs before paint), nothing on the server.
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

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
  /**
   * Whether a child is signed in for this request. False: Notebook until a child signs in
   * or picks a look (developer pages excepted). Defaults to true (developer previews).
   */
  signedIn?: boolean;
  children: ReactNode;
}

export function LookProvider({
  initialLook,
  chooserOn,
  chosen: chosenAtStart = false,
  signedIn = true,
  children,
}: LookProviderProps) {
  const pathname = usePathname();
  // The look this device holds (the cookie, then the child's picks), and whether it is drawn.
  const [deviceLook, setDeviceLook] = useState<Look>(chooserOn ? initialLook : DEFAULT_LOOK);
  const [following, setFollowing] = useState(chooserOn && signedIn);
  const look = appLook(chooserOn, following, deviceLook, pathname);
  const [chosen, setChosen] = useState(chooserOn && chosenAtStart);
  const [message, setMessage] = useState('');
  const shown = useRef<Look>(look);
  const keeper = useRef<LookKeeper | null>(null);
  // The look the cookie held when the page was drawn (null: nothing chosen yet).
  const keptAtStart = useRef<Look | null>(chooserOn && chosenAtStart ? initialLook : null);

  // Made once, on first use in the browser (never on the server).
  const getKeeper = useCallback((): LookKeeper => {
    if (!keeper.current) keeper.current = createLookKeeper({ device: browserDevice(), kept: keptAtStart.current });
    return keeper.current;
  }, []);

  // <html> carries the look while the app is on screen. On a full load AppLook's script
  // has set it already; on a move into the app without a reload (from the front page,
  // which is always Notebook) this sets it before paint. Leaving the app puts the
  // default back, so the pages outside it are Notebook again.
  useBeforePaint(() => {
    if (!chooserOn) return;
    const root = document.documentElement;
    root.setAttribute('data-look', shown.current);
    return () => root.setAttribute('data-look', DEFAULT_LOOK);
  }, [chooserOn]);

  // A sign-in or sign-out without a reload, or a move onto or off a developer page,
  // changes the look drawn: <html> follows before paint (no cross-fade).
  useBeforePaint(() => {
    if (!chooserOn || shown.current === look) return;
    shown.current = look;
    document.documentElement.setAttribute('data-look', look);
  }, [chooserOn, look]);

  const followSignIn = useCallback(
    (now: boolean) => {
      if (chooserOn) setFollowing(now);
    },
    [chooserOn],
  );

  // A save that never got its answer (offline, or the tab closed first) is re-sent quietly.
  useEffect(() => {
    if (chooserOn) void getKeeper().resendUnsaved();
  }, [chooserOn, getKeeper]);

  // A look the child picked (or the one it goes back to): it is drawn, since picking means
  // a child is here (the last step of sign-up comes straight after the account is made).
  const show = useCallback((next: Look, fade: boolean) => {
    if (shown.current === next) {
      setDeviceLook(next);
      setFollowing(true);
      return;
    }
    shown.current = next;
    const update = () => {
      document.documentElement.setAttribute('data-look', next);
      flushSync(() => {
        setDeviceLook(next);
        setFollowing(true);
      });
    };
    if (fade) withCrossFade(update);
    else update();
  }, []);

  const setLook = useCallback(
    async (next: Look): Promise<boolean> => {
      if (!chooserOn || !isLook(next)) return false;
      // Kept on this device before anything else happens (the cookie is written synchronously).
      const settling = getKeeper().pick(next);
      show(next, true);
      setMessage(lookAnnouncement(next));
      const settled = await settling;
      if (settled.ok) setChosen(true);
      // Only the latest tap decides what stays on screen.
      if (!settled.latest || settled.ok) return settled.ok;
      const back = settled.back ?? DEFAULT_LOOK;
      show(back, false);
      setMessage(lookAnnouncement(back));
      return false;
    },
    [chooserOn, show, getKeeper],
  );

  const value = useMemo<LookContextValue>(
    () => ({ look, chooserOn, forced: false, chosen, setLook }),
    [look, chooserOn, chosen, setLook],
  );

  return (
    <LookSignInContext.Provider value={followSignIn}>
      <LookContext.Provider value={value}>
        {children}
        {chooserOn ? (
          <div role="status" aria-live="polite" className="sr-only">
            {message}
          </div>
        ) : null}
      </LookContext.Provider>
    </LookSignInContext.Provider>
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
