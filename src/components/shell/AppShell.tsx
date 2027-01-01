'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import BottomNav from '@/components/BottomNav';
import PageColumn from '@/components/ui/PageColumn';
import RoughFilter from '@/components/ui/RoughFilter';
import { useLook } from '@/lib/look/LookProvider';
import { isAppChromeHidden, isBottomNavHidden, isFocusPath, type TabHref } from '@/lib/navVisibility';

// The responsive app shell for every screen under (app). See
// design/NOTEBOOK-BUILD-PLAN.md section 5.6.
//
//   under `tab` (700px)    bottom tabs, content full width
//   `tab` to `lap`         ink rail (96px) fixed on the left, ring binding on its edge
//   from `lap` (1360px)    sidebar (232px), pink margin line down the content's left
//
// The dress follows the look through tokens (BottomNav, and "The shell's dress" in
// src/app/globals.css): in Adventure the rail is a night sky, the binding and the
// margin line draw nothing, and the lit tab joins the page with curved corners.
//
// The layout is chosen by CSS breakpoints only (tab:/lap: classes), never by
// measuring the window in JavaScript, so the server's first paint is already the
// right layout and nothing shifts. What depends on the route (the path is known on
// the server too) is decided by the pure helpers in src/lib/navVisibility.ts:
//
//   - isAppChromeHidden: no navigation at any width (front door, sign-in, parent,
//     pricing, public profiles, running tests, flashcard sessions);
//   - isFocusPath: focus mode. The phone tabs hide and the laptop sidebar stays
//     the rail, so the maths gets the width;
//   - isBottomNavHidden: the phone tabs also hide here (practice sessions).
//
// Every page is wrapped in <PageColumn> (the 560px legacy column); a page that has
// its own wide layout renders <WidePage> and the column lets go (see PageColumn).
//
// Shell CSS variables, set on the root element for everything inside it
// (fixed bars, sheets, toasts):
//   --shell-left    width of the rail or sidebar: 0, 96px or 232px
//   --shell-inset   where content may start, clear of the ring binding:
//                   0, 128px or 264px (full-bleed fixed layers use this)
//   --shell-bottom  height of the phone tabs including the safe area, or 0
//                   when they are hidden or on tablet and laptop
//   --content-max   set by PageColumn: 560px, or none on a wide page
//   --shell-fab     phones only: the room kept at the bottom of <main> for the
//                   floating "Ask Sparky" button, or 0 (set in globals.css,
//                   "The floating Ask Sparky button")
//   --shell-fab-lane phones only: the width that button takes at the screen's
//                   right edge (with a gap), or 0
// Usage: `left-[var(--shell-left,0px)]`, `bottom-[var(--shell-bottom,0px)]`,
// a toast centred on the content: `left-[calc(50%_+_var(--shell-left,0px)_/_2)]`.

export interface AppShellProps {
  children: ReactNode;
  /** Fixed and invisible extras rendered inside the shell (Sparky, install tip, service worker). */
  overlays?: ReactNode;
}

/** The shell variables for the root element (see the list above). */
export function shellVars(bare: boolean, focus: boolean, phoneTabsHidden: boolean): string {
  return bare
    ? '[--shell-left:0px] [--shell-inset:0px] [--shell-bottom:0px]'
    : [
        '[--shell-left:0px] [--shell-inset:0px] tab:[--shell-left:96px] tab:[--shell-inset:128px]',
        focus ? '' : 'lap:[--shell-left:232px] lap:[--shell-inset:264px]',
        phoneTabsHidden
          ? '[--shell-bottom:0px]'
          : '[--shell-bottom:calc(70px_+_env(safe-area-inset-bottom,0px))] tab:[--shell-bottom:0px]',
      ].join(' ');
}

export interface ShellChromeProps {
  bare: boolean;
  focus: boolean;
  phoneTabsHidden: boolean;
  children: ReactNode;
  /**
   * Developer previews only (/dev/shell/states): draw the page area as a plain
   * <div> (no second <main>, no duplicate id) and light this tab.
   */
  preview?: { current: TabHref | null };
}

/**
 * The navigation, its decoration and the page area: everything inside the shell's
 * root element after the skip link. AppShell uses it for every page; the shell
 * story draws it inside small frames to show each state in each look.
 */
export function ShellChrome({ bare, focus, phoneTabsHidden, children, preview }: ShellChromeProps) {
  // `pb-[var(--shell-fab)]`: on a phone, room so the page's last card or button can
  // be scrolled clear of the floating "Ask Sparky" button (0 where it is not shown).
  const mainPad = bare
    ? ''
    : `pb-[var(--shell-fab,0px)] tab:ml-[var(--shell-left)] tab:pl-14 tab:pr-7 ${focus ? '' : 'lap:pl-[92px] lap:pr-11'}`;

  return (
    <>
      {!bare && (
        <BottomNav
          focus={focus}
          phoneHidden={phoneTabsHidden}
          {...(preview ? { current: preview.current } : {})}
        />
      )}

      {!bare && (
        <>
          {/* Ring binding on the rail's edge (decoration; Notebook only: --rail-binding). */}
          <div
            aria-hidden="true"
            className="hidden tab:block fixed inset-y-0 left-[calc(var(--shell-left)_-_9px)] w-10 z-[51] pointer-events-none rail-binding"
          />
          {/* Pink margin line down the content's left edge (laptop sidebar only;
              the canvas colour in Adventure, so it draws nothing there). */}
          {!focus && (
            <div
              aria-hidden="true"
              className="hidden lap:block fixed inset-y-0 left-[calc(var(--shell-left)_+_64px)] w-[2px] bg-margin pointer-events-none"
            />
          )}
        </>
      )}

      {preview ? (
        <div className={`bg-paper min-h-full ${mainPad}`}>
          <PageColumn>{children}</PageColumn>
        </div>
      ) : (
        <main id="main-content" tabIndex={-1} className={`bg-paper min-h-screen focus:outline-none ${mainPad}`}>
          <PageColumn>{children}</PageColumn>
        </main>
      )}
    </>
  );
}

export default function AppShell({ children, overlays }: AppShellProps) {
  const pathname = usePathname() ?? '';
  // The child's look, from the server (src/lib/look/). Always 'notebook' while LOOK_CHOOSER is off.
  const { look } = useLook();
  const bare = isAppChromeHidden(pathname);
  const focus = !bare && isFocusPath(pathname);
  const phoneTabsHidden = bare || focus || isBottomNavHidden(pathname);

  return (
    <div data-look={look} data-shell={bare ? 'bare' : focus ? 'focus' : 'full'} className={shellVars(bare, focus, phoneTabsHidden)}>
      <RoughFilter />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:inline-flex focus:items-center focus:min-h-[48px] focus:px-4 focus:rounded-control focus:bg-card focus:text-ink focus:border-2 focus:border-line-strong focus:shadow-hard-sm focus:text-label focus:font-extrabold focus-visible:outline-offset-[-5px]"
      >
        Skip to content
      </a>

      <ShellChrome bare={bare} focus={focus} phoneTabsHidden={phoneTabsHidden}>
        {children}
      </ShellChrome>

      {overlays}
    </div>
  );
}
