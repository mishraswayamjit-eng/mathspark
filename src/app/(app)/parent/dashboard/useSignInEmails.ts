'use client';

import { useEffect, useState } from 'react';
import { logError } from '@/lib/logger';
import {
  changeEmailMessage, linkSentLine, secondEmailMessage, type SignInEmails,
} from '@/lib/parent/signInEmails';

// The data and the requests behind the "Sign-in emails" card (SignInEmails.tsx):
// GET and PATCH /api/parent/emails, POST /api/parent/emails/change. The server's
// own text never reaches the parent: each status maps to a plain line
// (src/lib/parent/signInEmails.ts).

export type EmailDialog = 'second' | 'account' | null;

async function problemOf(res: Response): Promise<string | undefined> {
  try {
    const body: unknown = await res.json();
    const error = body && typeof body === 'object' ? (body as { error?: unknown }).error : undefined;
    return typeof error === 'string' ? error : undefined;
  } catch {
    return undefined;
  }
}

export function useSignInEmails(enabled: boolean) {
  const [data, setData] = useState<SignInEmails | null>(null);
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<EmailDialog>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    fetch('/api/parent/emails')
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((d: SignInEmails) => { if (live) setData(d); })
      .catch((err) => { logError('[parent/dashboard] fetch emails', err); if (live) setFailed(true); });
    return () => { live = false; };
  }, [enabled]);

  function open(which: Exclude<EmailDialog, null>) {
    setDialog(which);
    setError(null);
    setNotice(null);
  }

  function close() {
    setDialog(null);
    setError(null);
  }

  async function saveSecond(email: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/parent/emails', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ secondEmail: email }),
      });
      if (!res.ok) {
        const problem = await problemOf(res);
        logError('[parent/dashboard] save second email', new Error(`HTTP ${res.status}`));
        setError(secondEmailMessage(res.status, problem));
        return;
      }
      const body: { secondEmail?: string | null } = await res.json();
      const saved = typeof body.secondEmail === 'string' ? body.secondEmail : null;
      setData((d) => (d ? { ...d, secondEmails: saved ? [saved] : [] } : d));
      setNotice(saved ? 'Saved. Your child can sign in again with that email too.' : 'Removed.');
      setDialog(null);
    } catch (err) {
      logError('[parent/dashboard] save second email', err);
      setError(secondEmailMessage(0));
    } finally {
      setBusy(false);
    }
  }

  async function sendChange(change: { newEmail: string; password: string }) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/parent/emails/change', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(change),
      });
      if (!res.ok) {
        const problem = await problemOf(res);
        logError('[parent/dashboard] change email', new Error(`HTTP ${res.status}`));
        setError(changeEmailMessage(res.status, problem));
        return;
      }
      setNotice(linkSentLine(change.newEmail.trim().toLowerCase()));
      setDialog(null);
    } catch (err) {
      logError('[parent/dashboard] change email', err);
      setError(changeEmailMessage(0));
    } finally {
      setBusy(false);
    }
  }

  return { data, failed, dialog, busy, error, notice, open, close, saveSecond, sendChange };
}
