'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import LoadingState from '@/components/ui/LoadingState';
import { logError } from '@/lib/logger';
import { TOO_MANY_TRIES, TRY_AGAIN } from '../_parts/messages';
import ConfirmNewEmailView, { type ConfirmState } from './ConfirmNewEmailView';

// The link emailed to a new parent email (POST /api/parent/emails/change) opens
// here. Nothing happens on opening (mail scanners open links too): the parent
// presses "Yes, use this email", which sends POST /api/parent/emails/confirm.

function ConfirmNewEmail() {
  const token = useSearchParams()?.get('token') ?? '';
  const [state, setState] = useState<ConfirmState>(token ? 'ready' : 'invalid');
  const [email, setEmail] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const back = `/auth/confirm-new-email?token=${encodeURIComponent(token)}`;
  const signInHref = `/auth/login?callbackUrl=${encodeURIComponent(back)}`;

  async function confirm() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/parent/emails/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      if (res.status === 401) { setState('sign_in'); return; }
      if (res.status === 400) { setState('invalid'); return; }
      if (res.status === 409) { setState('taken'); return; }
      if (!res.ok) {
        logError('[auth/confirm-new-email]', new Error(`HTTP ${res.status}`));
        setError(res.status === 429 ? TOO_MANY_TRIES : TRY_AGAIN);
        return;
      }
      const body: { email?: unknown } = await res.json();
      setEmail(typeof body.email === 'string' ? body.email : null);
      setState('done');
    } catch (err) {
      logError('[auth/confirm-new-email]', err);
      setError(TRY_AGAIN);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ConfirmNewEmailView
      state={state}
      email={email}
      signInHref={signInHref}
      saving={saving}
      error={error}
      onConfirm={() => void confirm()}
    />
  );
}

export default function ConfirmNewEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-paper px-4 py-6"><LoadingState rows={3} /></div>}>
      <ConfirmNewEmail />
    </Suspense>
  );
}
