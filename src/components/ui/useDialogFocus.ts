'use client';

import { useEffect, useRef, type RefObject } from 'react';

// The one keyboard behaviour for a dialog or sheet (ShareSheet, the animated
// walkthrough, any new dialog):
//   - focus moves into the dialog (its first control, else the dialog itself:
//     give it tabIndex={-1});
//   - Tab and Shift+Tab stay inside it;
//   - Escape calls `onClose`;
//   - when it closes, focus goes back to whatever opened it.
// Mount the dialog when it opens (the hook runs once per mount).
//
//   const ref = useRef<HTMLDivElement>(null);
//   useDialogFocus(ref, onClose);
//   return <div ref={ref} role="dialog" aria-modal="true" tabIndex={-1}>…</div>;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useDialogFocus(ref: RefObject<HTMLElement>, onClose: () => void): void {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusables = () =>
      Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);

    (focusables()[0] ?? node).focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !node) return;
      const list = focusables();
      if (list.length === 0) {
        e.preventDefault();
        node.focus();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !node.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !node.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener && document.contains(opener)) opener.focus();
    };
  }, [ref]);
}
