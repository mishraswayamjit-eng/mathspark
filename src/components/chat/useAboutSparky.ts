'use client';

import { useCallback, useEffect, useState } from 'react';
import { ABOUT_SPARKY_SEEN_KEY } from '@/lib/chatAboutSparky';

/**
 * Whether "About Sparky" (src/lib/chatAboutSparky.ts) is showing in a chat.
 * Open by itself the first time the chat is opened on this device, until the
 * child taps "Got it"; `toggle` is the header's "About Sparky" button.
 * Starts closed so the server and the first browser render match; the device
 * is checked right after.
 */
export function useAboutSparky() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(ABOUT_SPARKY_SEEN_KEY) === '1';
    } catch {
      // Storage blocked: show it (telling the child again is the safe side).
    }
    if (!seen) setOpen(true);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    try {
      localStorage.setItem(ABOUT_SPARKY_SEEN_KEY, '1');
    } catch {
      // Storage blocked: it shows again next time, which is fine.
    }
  }, []);

  const toggle = useCallback(() => {
    if (open) close();
    else setOpen(true);
  }, [open, close]);

  return { open, close, toggle };
}
