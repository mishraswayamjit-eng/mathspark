'use client';

import { useCallback, useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Button from '@/components/ui/Button';
import LoadingState from '@/components/ui/LoadingState';
import { logError } from '@/lib/logger';
import AuthScreen from '../_parts/AuthScreen';
import { FormMessage } from '../_parts/Field';
import { TRY_AGAIN } from '../_parts/messages';

// The page behind the "Unsubscribe" link in the weekly email. Opening it turns
// the weekly email off straight away (one click, no sign-in); a button turns it
// back on if that was a mistake.

type View = 'working' | 'off' | 'on' | 'invalid' | 'trouble';

const HEADER = { title: 'Weekly email', backHref: '/', backLabel: 'Back to the front page' };

function Unsubscribe() {
  const token = useSearchParams().get('token') ?? '';
  const [view, setView] = useState<View>('working');
  const [busy, setBusy] = useState(false);

  const send = useCallback(async (resubscribe: boolean) => {
    try {
      const res = await fetch('/api/reports/unsubscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token, resubscribe }),
      });
      if (res.ok) setView(resubscribe ? 'on' : 'off');
      else setView(res.status === 400 ? 'invalid' : 'trouble');
    } catch (err) {
      logError('[auth/unsubscribe] request', err);
      setView('trouble');
    }
  }, [token]);

  useEffect(() => {
    if (!token) { setView('invalid'); return; }
    void send(false);
  }, [token, send]);

  async function change(resubscribe: boolean) {
    setBusy(true);
    await send(resubscribe);
    setBusy(false);
  }

  if (view === 'working') {
    return <div className="min-h-screen bg-paper px-4 py-6"><LoadingState rows={2} /></div>;
  }

  if (view === 'invalid') {
    return (
      <AuthScreen
        {...HEADER}
        icon="mail"
        heading="This link didn't work"
        line="Please use the unsubscribe link in your most recent MathSpark email."
      >
        <Button full href="/">Go to MathSpark</Button>
      </AuthScreen>
    );
  }

  if (view === 'trouble') {
    return (
      <AuthScreen {...HEADER} icon="replay" heading="We couldn't finish that">
        <div className="space-y-4">
          <FormMessage>{TRY_AGAIN}</FormMessage>
          <Button full loading={busy} onClick={() => void change(false)}>Try again</Button>
        </div>
      </AuthScreen>
    );
  }

  if (view === 'on') {
    return (
      <AuthScreen
        {...HEADER}
        icon="mail"
        heading="The weekly email is back on"
        line="You'll hear from us after a week with some practice in it."
      >
        <Button full variant="secondary" loading={busy} onClick={() => void change(false)}>Unsubscribe again</Button>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      {...HEADER}
      icon="check"
      iconTone="success"
      heading="You're unsubscribed"
      line="We won't send the weekly email any more. Your child's practice is not affected."
    >
      <Button full variant="secondary" loading={busy} onClick={() => void change(true)}>Turn the weekly email back on</Button>
    </AuthScreen>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-paper px-4 py-6"><LoadingState rows={2} /></div>}>
      <Unsubscribe />
    </Suspense>
  );
}
