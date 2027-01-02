'use client';

import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import Sparky from '@/components/Sparky';
import { subscribeOpenSparky } from '@/lib/sparkyContext';
import { isPracticeSessionPath, isSparkyWidgetHidden, isTestResultsPath } from '@/lib/navVisibility';
import { useStudent } from '@/components/shell/StudentProvider';

// Only this button is in the app shell's eager bundle. The chat panel (and with
// it the message list, VisualBoard, SketchPad and voice) is a separate chunk,
// fetched when the child first reaches for Sparky.
//
// Phones: the floating button opens the panel. From `tab` (700px) the button is
// hidden and the "Ask Sparky" item in the rail or sidebar (BottomNav) opens the
// same panel through requestOpenSparky(), the channel pages already use.
// Fixed positions read the shell's CSS variables (see AppShell): --shell-left
// (rail or sidebar width) and --shell-bottom (height of the phone tabs, or 0).
//
// The button never sits on page content or a bottom bar's buttons. The rules are
// in src/app/globals.css ("The floating Ask Sparky button"), keyed on the
// `data-sparky-fab` marker below:
//   - no bar fixed to the bottom: the shell's <main> gets --shell-fab of bottom
//     padding, so the page's last card or button can be scrolled clear of it;
//   - a focus screen's ActionBar (`data-sticky-bar="dock"`): the bar keeps a lane
//     free at its right end and the button docks there (--fab-lift 6px);
//   - any other bar fixed to the bottom (the leaderboard's "my rank" bar, the
//     install note: `data-sticky-bar`): the button lifts above it (--fab-lift
//     112px: the tallest, the install note with its 48px buttons, plus a gap).

/** What shows for the moment between the tap and the panel's code arriving. */
function PanelLoading() {
  return (
    <div
      className="fixed z-[70] flex flex-col items-center justify-center gap-3 bg-paper border-line-strong bottom-0 left-[var(--shell-left,0px)] right-0 max-w-[512px] mx-auto rounded-t-card border-outline border-b-0 h-[56dvh] min-[1360px]:left-auto min-[1360px]:right-4 min-[1360px]:bottom-4 min-[1360px]:mx-0 min-[1360px]:w-[400px] min-[1360px]:max-w-none min-[1360px]:h-[min(78dvh,700px)] min-[1360px]:rounded-card min-[1360px]:border-b-outline min-[1360px]:shadow-hard"
      role="dialog"
      aria-label="Sparky chat"
      aria-busy="true"
    >
      <Sparky mood="thinking" size={64} />
      <p className="text-ink-muted font-semibold text-label">Loading…</p>
    </div>
  );
}

const SparkyPanel = dynamic(() => import('@/components/shell/SparkyPanel'), {
  ssr: false,
  loading: () => <PanelLoading />,
});

/** Start fetching the panel's code early (finger down / pointer over the button). */
export function preloadSparkyPanel() {
  import('@/components/shell/SparkyPanel').catch(() => {
    // Offline: the real open will try again and show the loading sheet meanwhile.
  });
}

/**
 * The floating round "Ask Sparky" button (phones only: hidden from `tab`). Its
 * dress follows the look: a white disc with an ink outline and hard shadow in
 * Notebook; no outline and a soft shadow in Adventure (`border-outline`, the
 * look's `shadow-hard-sm`), with gold Sparky. Exported for the shell story.
 */
export const SparkyFab = forwardRef<HTMLButtonElement, { onOpen: () => void }>(function SparkyFab({ onOpen }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      onPointerEnter={preloadSparkyPanel}
      onTouchStart={preloadSparkyPanel}
      onFocus={preloadSparkyPanel}
      aria-label="Ask Sparky"
      className="fixed right-4 z-[55] bottom-[calc(max(var(--shell-bottom,0px),env(safe-area-inset-bottom,0px))_+_var(--fab-lift,12px))] bg-card border-outline border-line-strong rounded-full p-1.5 shadow-hard-sm active:scale-95 transition-transform tab:hidden"
    >
      <Sparky mood="happy" size={44} />
      <span className="absolute -top-1 -right-1 w-5 h-5 bg-action rounded-full border-2 border-card flex items-center justify-center">
        <span className="text-white text-caption leading-none font-extrabold" aria-hidden="true">?</span>
      </span>
    </button>
  );
});

export default function SparkyWidget() {
  const pathname = usePathname();
  // The signed-in child comes with the page from the server (see StudentProvider),
  // so the button is in the first paint: no waiting for an effect, and the same
  // on server and client.
  const { student } = useStudent();

  const [open, setOpen] = useState(false);
  // True once the child has opened the panel: from then on it stays mounted
  // (hidden while closed) so the conversation is kept. Until then nothing of the
  // chat runs, so no chat history is fetched on ordinary page loads.
  const [activated, setActivated] = useState(false);

  // Hide on the same routes as the bottom nav, plus the full /chat page itself,
  // and whenever no child is signed in.
  const hidden = !student || isSparkyWidgetHidden(pathname);

  // A practice session keeps the screen clear: no floating button there. The
  // widget itself stays, so the session's own "Ask Sparky" buttons still open the chat.
  // The same goes for a Living Maths lesson, where the button sat on top of the choices.
  // A test's results review has no navigation and no floating button either: each opened
  // question there has its own "Ask Sparky".
  const noFloatingButton =
    isPracticeSessionPath(pathname) || /^\/learn\/living\/[^/]+/.test(pathname) || isTestResultsPath(pathname);

  // Auto-close the sheet whenever the student navigates to another page.
  useEffect(() => { setOpen(false); }, [pathname]);

  // Leaving for a screen without the widget drops the panel entirely, as before.
  useEffect(() => {
    if (hidden) {
      setOpen(false);
      setActivated(false);
    }
  }, [hidden]);

  const openPanel = useCallback(() => {
    setActivated(true);
    setOpen(true);
  }, []);

  const closePanel = useCallback(() => setOpen(false), []);

  // The round button is gone while the panel is open. When the panel closes and
  // focus has nowhere to go (it was in the panel, or on this button), put it on
  // the button again so a keyboard child carries on from where they were.
  const fabRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      return;
    }
    if (!wasOpenRef.current) return;
    wasOpenRef.current = false;
    const now = document.activeElement;
    const lost = !now || now === document.body || (now instanceof HTMLElement && now.getClientRects().length === 0);
    if (lost && fabRef.current) fabRef.current.focus();
  }, [open]);

  // Let pages (e.g. the practice result bubble) open the widget.
  useEffect(() => {
    if (hidden) return undefined;
    return subscribeOpenSparky(openPanel);
  }, [hidden, openPanel]);

  if (hidden) return null;

  return (
    <>
      {/* Present whenever this screen has the floating button (open or not), so the
          space kept for it does not jump when the panel opens. Phones only (CSS). */}
      {!noFloatingButton && <span data-sparky-fab="" hidden />}

      {/* ── Floating action button ── */}
      {!open && !noFloatingButton && <SparkyFab ref={fabRef} onOpen={openPanel} />}

      {/* ── Chat panel (separate chunk) ──
          The wrapper also hides the loading sheet if the child moves on before
          the panel's code has arrived. */}
      {activated && (
        <div hidden={!open}>
          <SparkyPanel open={open} onClose={closePanel} />
        </div>
      )}
    </>
  );
}
