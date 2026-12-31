'use client';

import { useCallback, useState } from 'react';
import { logError } from '@/lib/logger';
import { UNLOCK_NOT_NOW_LINE, unlockMessage } from '@/lib/parent/grownUpLock';

// The client side of the parent lock (src/lib/parent/grownUpLock.ts). A page
// calls `lock()` when the server answers 403 { code: 'parent_locked' } (or tells
// it the area is locked), shows <GrownUpsDialog> while `locked`, and reloads its
// data when `opened` changes (it goes up by one each time the password opens it).
// The server is the one that enforces the lock; this only asks for the password.

export function useGrownUpLock(initiallyLocked = false) {
  const [locked, setLocked] = useState(initiallyLocked);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [opened, setOpened] = useState(0);

  const lock = useCallback(() => {
    setLocked(true);
    setMessage(null);
  }, []);

  const unlock = useCallback(async (password: string): Promise<boolean> => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/parent/unlock', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        if (res.status !== 403) logError('[parent/lock] unlock', new Error(`HTTP ${res.status}`));
        setMessage(unlockMessage(res.status));
        return false;
      }
      setLocked(false);
      setOpened((n) => n + 1);
      return true;
    } catch (err) {
      logError('[parent/lock] unlock', err);
      setMessage(UNLOCK_NOT_NOW_LINE);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return { locked, busy, message, opened, lock, unlock };
}
