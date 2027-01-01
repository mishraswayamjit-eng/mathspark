'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { logError } from '@/lib/logger';
import LoadingState from '@/components/ui/LoadingState';
import Note from '@/components/ui/Note';
import Button from '@/components/ui/Button';
import ParentFrame from '../_parts/ParentFrame';
import { LockedParentScreen } from '../_parts/GrownUpsDialog';
import { useGrownUpLock } from '../_parts/useGrownUpLock';
import { repliedLocked } from '@/lib/parent/grownUpLock';
import type { BillingSummary, PlanOption } from '@/lib/billing/offers';
import { BILLING_NOT_NOW_LINE, BILLING_OPEN_SOON_LINE } from '@/lib/billing/words';
import PlanView, { optionKey } from './PlanView';

type Body = { action: string; planKey?: string; period?: string };

/** A fresh id for one press of a button: the server applies the same id once. */
function newRequestId(): string {
  const c = typeof crypto !== 'undefined' ? crypto : null;
  if (c && 'randomUUID' in c) return c.randomUUID();
  return `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

const DONE_LINE = 'Done. Your plan is up to date.';

// "Your plan": the grown-up area (the parent lock, src/lib/parent/grownUpLock.ts),
// shown only when payments are on. With payments off the server answers 404 and
// the page says plans open soon.
export default function PlanPage() {
  const router = useRouter();
  const { status } = useSession();
  const lock = useGrownUpLock();
  const { lock: relock } = lock;
  const [state, setState] = useState<'loading' | 'locked' | 'off' | 'failed' | 'ready'>('loading');
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [canPay, setCanPay] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/parent/billing', { cache: 'no-store' });
      if (await repliedLocked(res)) {
        setState('locked');
        relock();
        return;
      }
      if (res.status === 404) { setState('off'); return; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { summary: BillingSummary; canPay: boolean };
      setSummary(data.summary);
      setCanPay(Boolean(data.canPay));
      setState('ready');
    } catch (err) {
      logError('[parent/plan] load', err);
      setState('failed');
    }
  }, [relock]);

  useEffect(() => {
    if (status === 'authenticated') void load();
  }, [status, load]);

  if (status === 'unauthenticated') {
    if (typeof window !== 'undefined') router.replace('/auth/login');
    return null;
  }

  async function send(key: string, body: Body) {
    setBusy(key);
    setMessage('');
    try {
      const res = await fetch('/api/parent/billing', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...body, requestId: newRequestId() }),
      });
      if (await repliedLocked(res)) { setState('locked'); relock(); return; }
      const data = (await res.json().catch(() => null)) as { summary?: BillingSummary | null; error?: string } | null;
      if (!res.ok) {
        logError('[parent/plan] change', new Error(`HTTP ${res.status}`));
        setMessage(res.status === 409 && data?.error ? data.error : BILLING_NOT_NOW_LINE);
        if (res.status === 409) void load();
        return;
      }
      if (data?.summary) setSummary(data.summary);
      setMessage(DONE_LINE);
    } catch (err) {
      logError('[parent/plan] change', err);
      setMessage(BILLING_NOT_NOW_LINE);
    } finally {
      setBusy(null);
    }
  }

  function choose(o: PlanOption) {
    const body: Body = o.kind === 'start'
      ? { action: 'start', planKey: o.planKey, period: o.period }
      : { action: 'change', planKey: o.planKey };
    void send(optionKey(o), body);
  }

  const lockDialog = {
    busy: lock.busy,
    message: lock.message,
    onUnlock: (password: string) => {
      void lock.unlock(password).then((ok) => { if (ok) { setState('loading'); void load(); } });
    },
    onCancel: () => router.push('/parent/dashboard'),
  };

  if (state === 'locked') {
    return <LockedParentScreen title="Your plan" asking onAsk={() => {}} dialog={lockDialog} />;
  }

  return (
    <ParentFrame header={{ title: 'Your plan', backHref: '/parent/dashboard', backLabel: 'Back to the parent dashboard' }} width="narrow">
      {state === 'loading' && <div className="pt-4"><LoadingState rows={3} label="Getting your plan" /></div>}
      {state === 'off' && (
        <div className="pt-4"><Note title="Plans open soon">{BILLING_OPEN_SOON_LINE}</Note></div>
      )}
      {state === 'failed' && (
        <div className="pt-4">
          <Note title="Your plan" actions={<Button variant="secondary" onClick={() => { setState('loading'); void load(); }}>Try again</Button>}>
            {BILLING_NOT_NOW_LINE}
          </Note>
        </div>
      )}
      {state === 'ready' && summary && (
        <PlanView
          summary={summary}
          canPay={canPay}
          busy={busy}
          message={message}
          onChoose={choose}
          onExtraPlace={() => void send('extra', { action: 'extra_child' })}
          onCancel={() => void send('cancel', { action: 'cancel' })}
        />
      )}
    </ParentFrame>
  );
}
