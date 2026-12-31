'use client';

import { useCallback, useRef, useState } from 'react';
import { useLook } from '@/lib/look/LookProvider';
import type { Look } from '@/lib/look/looks';

// The choosing behaviour shared by the chooser cards and the sidebar switch.
//
// - `picked` is the look shown as chosen: none until the child has picked
//   (owner decision 3, 29 Dec: nothing pre-selected). With `fresh` (sign-up) a
//   choice already kept on this device does not count: the new child picks too.
// - `pick(look)` switches the whole screen at once (useLook().setLook: no reload,
//   a 200ms cross-fade, none under reduced motion, announced to screen readers)
//   and asks the server to keep it. If it is not kept, the look goes back
//   (LookProvider) and `notKept` turns on so the child gets a kind line.
// - Only the latest tap decides what stays chosen.

export interface LookPick {
  picked: Look | null;
  pick: (look: Look) => Promise<boolean>;
  notKept: boolean;
  /** Whether choosing is possible here (LOOK_CHOOSER on, not inside NotebookOnly). */
  available: boolean;
}

export function useLookPick({ fresh = false }: { fresh?: boolean } = {}): LookPick {
  const { look, chosen, chooserOn, forced, setLook } = useLook();
  const [pending, setPending] = useState<Look | null>(null);
  const [touched, setTouched] = useState(false);
  const [notKept, setNotKept] = useState(false);
  const ticket = useRef(0);

  const pick = useCallback(
    async (next: Look): Promise<boolean> => {
      const mine = ++ticket.current;
      setPending(next);
      setNotKept(false);
      const ok = await setLook(next);
      if (mine !== ticket.current) return ok;
      setPending(null);
      if (ok) setTouched(true);
      else setNotKept(true);
      return ok;
    },
    [setLook],
  );

  const settled = fresh ? touched : chosen || touched;
  return {
    picked: pending ?? (settled ? look : null),
    pick,
    notKept,
    available: chooserOn && !forced,
  };
}

/** Whether the look chooser is offered here: LOOK_CHOOSER on, and not a Notebook-only page. */
export function useChooserAvailable(): boolean {
  const { chooserOn, forced } = useLook();
  return chooserOn && !forced;
}
