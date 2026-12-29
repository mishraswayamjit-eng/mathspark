'use client';

import { useEffect, useState } from 'react';
import { logError } from '@/lib/logger';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import ListRow, { StatusPill } from '@/components/ui/ListRow';
import { PinField, FormMessage } from '../../auth/_parts/Field';
import { TOO_MANY_TRIES } from '../../auth/_parts/messages';
import { isUnlimitedPlan } from '@/lib/usageLimits';
import { MONETIZATION_ENABLED } from '@/lib/monetization';

interface Child {
  id:                      string;
  name:                    string;
  grade:                   number;
  /** Whether a login PIN has been set (the PIN itself never reaches the browser). */
  hasPin?:                 boolean;
  subscriptionId:          string | null;
  dailyUsageMinutes:       number;
  lastActiveDate:          string | null;
  aiChatMessagesUsedToday: number;
  subscription:            { name: string; tier: number; dailyLimitMinutes: number; aiChatDailyLimit: number } | null;
}

function PlanBadge({ sub }: { sub: Child['subscription'] }) {
  return <StatusPill label={sub ? sub.name : 'No plan'} />;
}

/** A plain message for a request that did not go through; the server's own text stays in the log. */
function plainMessage(status: number, fallback: string): string {
  return status === 429 ? TOO_MANY_TRIES : fallback;
}

const REMOVE_MESSAGE = "We couldn't remove this child just now. Please try again.";
const PIN_MESSAGE = "We couldn't save the PIN just now. Please try again.";

/** A quiet text button that is still a 48px touch target. */
const quietButtonClass =
  'inline-flex items-center justify-center min-h-[48px] px-2 text-label font-extrabold text-ink-muted underline underline-offset-4 hover:text-ink disabled:opacity-50';

export default function ParentDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [children, setChildren] = useState<Child[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId,    setBusyId]    = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  // "Set / change PIN": which child's form is open, what is typed, and the last result.
  const [pinEditId, setPinEditId] = useState<string | null>(null);
  const [pinValue,  setPinValue]  = useState('');
  const [pinBusy,   setPinBusy]   = useState(false);
  const [pinMsg,    setPinMsg]    = useState<{ childId: string; ok: boolean; text: string } | null>(null);
  // The child whose "Practice →" could not start a session, if any.
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/auth/login');
  }, [status, router]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/parent/children')
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((d) => { setChildren(d.children ?? []); setLoading(false); })
      .catch((err) => { logError('[parent/dashboard] fetch children', err); setLoading(false); });
  }, [status]);

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-paper pb-16">
        <PageHeader title="Parent dashboard" />
        <div className="max-w-lg mx-auto px-4 pt-4">
          <LoadingState rows={2} shape="card" label="Getting your children's details" />
        </div>
      </div>
    );
  }

  async function removeChild(childId: string) {
    setBusyId(childId);
    setRemoveError(null);
    try {
      const res = await fetch(`/api/parent/children/${childId}`, { method: 'DELETE' });
      if (!res.ok) {
        logError('[parent/dashboard] remove child', new Error(`HTTP ${res.status}`));
        setRemoveError(plainMessage(res.status, REMOVE_MESSAGE));
        return;
      }
      setChildren((prev) => prev.filter((c) => c.id !== childId));
      setConfirmId(null);
    } catch (err) {
      logError('[parent/dashboard] remove child', err);
      setRemoveError(REMOVE_MESSAGE);
    } finally {
      setBusyId(null);
    }
  }

  // Save a new 4-digit PIN for one child (also the way back in after a forgotten PIN).
  async function saveChildPin(childId: string) {
    if (!/^\d{4}$/.test(pinValue)) {
      setPinMsg({ childId, ok: false, text: 'Please enter exactly 4 digits.' });
      return;
    }
    setPinBusy(true);
    setPinMsg(null);
    try {
      const res = await fetch(`/api/parent/children/${childId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pin: pinValue }),
      });
      if (!res.ok) {
        logError('[parent/dashboard] set child PIN', new Error(`HTTP ${res.status}`));
        setPinMsg({ childId, ok: false, text: plainMessage(res.status, PIN_MESSAGE) });
        return;
      }
      setChildren((prev) => prev.map((c) => (c.id === childId ? { ...c, hasPin: true } : c)));
      setPinEditId(null);
      setPinValue('');
      setPinMsg({ childId, ok: true, text: 'PIN saved. Your child can now log in with it.' });
    } catch (err) {
      logError('[parent/dashboard] set child PIN', err);
      setPinMsg({ childId, ok: false, text: PIN_MESSAGE });
    } finally {
      setPinBusy(false);
    }
  }

  // Signing out as the parent also ends any child session started from here
  // ("Practice →"), so the next person on this device does not land in it.
  async function signOutEverywhere() {
    try {
      await fetch('/api/student/session', { method: 'DELETE' });
    } catch (err) {
      logError('[parent/dashboard] end child session', err);
    }
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('mathspark_'))
        .forEach((k) => localStorage.removeItem(k));
    } catch { /* storage unavailable */ }
    signOut({ callbackUrl: '/auth/login' });
  }

  async function loginAsChild(childId: string, childName: string, childGrade: number) {
    // Set httpOnly cookie for API auth
    setLoginError(null);
    let ok = false;
    try {
      const res = await fetch('/api/student/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ studentId: childId }),
      });
      ok = res.ok;
    } catch (err) {
      logError('[parent/dashboard] start child session', err);
    }
    // Without the cookie the app would open as whoever was signed in before.
    if (!ok) {
      setLoginError(childId);
      return;
    }
    // Keep localStorage for UI display only
    localStorage.setItem('mathspark_student_id',    childId);
    localStorage.setItem('mathspark_student_name',  childName);
    localStorage.setItem('mathspark_student_grade', String(childGrade));
    router.push('/home');
  }

  const firstName = session?.user?.name?.split(' ')[0];

  return (
    <div className="min-h-screen bg-paper pb-16 animate-fade-in">
      <PageHeader
        title={firstName ? `Hi, ${firstName}` : 'Hi'}
        subtitle="Parent dashboard"
        right={<Button variant="secondary" onClick={signOutEverywhere}>Sign out</Button>}
      />

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-3">
        <SectionTitle link={{ label: 'Add child', href: '/parent/add-child' }}>Your children</SectionTitle>

        {children.length === 0 ? (
          <EmptyState
            title="No children yet"
            line="Add your child to get started"
            action={{ label: 'Add a child', href: '/parent/add-child' }}
          />
        ) : (
          <div className="space-y-3">
            {children.map((child) => {
              const limit      = child.subscription?.dailyLimitMinutes ?? 60;
              const unlimited  = !MONETIZATION_ENABLED || isUnlimitedPlan(limit);
              const usedPct    = unlimited ? 100 : Math.min(100, Math.round((child.dailyUsageMinutes / limit) * 100));
              const lastActive = child.lastActiveDate
                ? new Date(child.lastActiveDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                : 'Never';
              const usageLabel = unlimited ? 'Unlimited' : `${child.dailyUsageMinutes} / ${limit} min`;

              return (
                <Card key={child.id} as="section" aria-label={child.name}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-2">
                        <h3 className="font-display text-title text-ink">{child.name}</h3>
                        {MONETIZATION_ENABLED && <PlanBadge sub={child.subscription} />}
                      </div>
                      <p className="text-caption text-ink-muted">Grade {child.grade} · Last active: {lastActive}</p>
                    </div>
                    <Button
                      onClick={() => loginAsChild(child.id, child.name, child.grade)}
                      disabled={busyId === child.id}
                      aria-label={`Practise as ${child.name}`}
                    >
                      Practise <span aria-hidden="true">→</span>
                    </Button>
                  </div>

                  {/* Daily usage bar */}
                  <div className="mt-3">
                    <div className="flex justify-between gap-3 text-caption text-ink-muted mb-1">
                      <span>Today&apos;s usage</span>
                      {unlimited
                        ? <span className="text-success font-extrabold">Unlimited</span>
                        : <span>{usageLabel}</span>
                      }
                    </div>
                    <div className="ui-meter h-2.5" role="img" aria-label={`Today's usage: ${usageLabel}`}>
                      <div
                        className={`h-full transition-[width] ${unlimited ? 'bg-action' : usedPct >= 100 ? 'bg-retry' : usedPct >= 75 ? 'bg-star' : 'bg-action'}`}
                        style={{ width: unlimited ? '100%' : `${usedPct}%` }}
                      />
                    </div>
                  </div>

                  {MONETIZATION_ENABLED && (
                    <p className="text-caption text-ink-muted mt-2">
                      AI chats today: {child.aiChatMessagesUsedToday} / {child.subscription?.aiChatDailyLimit ?? 5}
                    </p>
                  )}

                  {loginError === child.id && (
                    <div className="mt-3">
                      <FormMessage>
                        {`We couldn't open ${child.name}'s practice just now. Please try again.`}
                      </FormMessage>
                    </div>
                  )}

                  {/* Login PIN: set one for a child added here, or replace a forgotten one */}
                  <div className="mt-3 border-t-2 border-line pt-3">
                    {pinEditId === child.id ? (
                      <div className="space-y-3">
                        <PinField
                          id={`pin-${child.id}`}
                          label={`New 4-digit PIN for ${child.name}`}
                          autoComplete="off"
                          value={pinValue}
                          onChange={(pin) => { setPinValue(pin); setPinMsg(null); }}
                        />
                        <div className="flex items-center gap-3">
                          <Button
                            full
                            onClick={() => saveChildPin(child.id)}
                            disabled={pinValue.length !== 4}
                            loading={pinBusy}
                          >
                            Save PIN
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => { setPinEditId(null); setPinValue(''); setPinMsg(null); }}
                            disabled={pinBusy}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-label text-ink-muted">
                          {child.hasPin
                            ? 'Login PIN is set.'
                            : `No login PIN yet. ${child.name} needs one to log in on their own.`}
                        </p>
                        <Button
                          variant="secondary"
                          className="shrink-0 whitespace-nowrap"
                          onClick={() => { setPinEditId(child.id); setPinValue(''); setPinMsg(null); }}
                        >
                          {child.hasPin ? 'Change PIN' : 'Set PIN'}
                        </Button>
                      </div>
                    )}
                    {pinMsg && pinMsg.childId === child.id && (
                      pinMsg.ok ? (
                        <p className="text-label font-bold text-success mt-2" role="status">{pinMsg.text}</p>
                      ) : (
                        <div className="mt-2"><FormMessage>{pinMsg.text}</FormMessage></div>
                      )
                    )}
                  </div>

                  {MONETIZATION_ENABLED && !child.subscriptionId && (
                    <div className="mt-3 border-t-2 border-line pt-3">
                      <Button variant="reward" full href="/pricing">
                        <span aria-hidden="true">⚡</span> Subscribe to unlock full access
                      </Button>
                    </div>
                  )}

                  <div className="mt-3 border-t-2 border-line pt-2 flex flex-col items-end gap-2">
                    {confirmId === child.id ? (
                      <div className="flex items-center flex-wrap justify-end gap-3">
                        <span className="text-label text-ink">Remove {child.name}?</span>
                        <Button
                          variant="retry"
                          onClick={() => removeChild(child.id)}
                          loading={busyId === child.id}
                          aria-label={`Confirm remove ${child.name}`}
                        >
                          Yes, remove
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => { setConfirmId(null); setRemoveError(null); }}
                          disabled={busyId === child.id}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setConfirmId(child.id); setRemoveError(null); }}
                        aria-label={`Remove ${child.name}`}
                        className={quietButtonClass}
                      >
                        Remove
                      </button>
                    )}
                    {confirmId === child.id && removeError && (
                      <div className="w-full"><FormMessage>{removeError}</FormMessage></div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {/* Quick links */}
        {MONETIZATION_ENABLED && (
          <div className="pt-3">
            <ListRow
              href="/pricing"
              emoji="💳"
              title="View plans and pricing"
              sub="Starter ₹500/mo · Advanced ₹1,500/mo · Unlimited ₹5,000/mo"
            />
          </div>
        )}
      </div>
    </div>
  );
}
