'use client';

import { useEffect, useState } from 'react';
import { logError } from '@/lib/logger';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Button from '@/components/ui/Button';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import { TOO_MANY_TRIES } from '../../auth/_parts/messages';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import ParentFrame from '../_parts/ParentFrame';
import { ChildCard, ChildGrid, DashboardLayout, DashboardSide, DashboardSkeleton, type Child } from './parts';

/** A plain message for a request that did not go through; the server's own text stays in the log. */
function plainMessage(status: number, fallback: string): string {
  return status === 429 ? TOO_MANY_TRIES : fallback;
}

const REMOVE_MESSAGE = "We couldn't remove this child just now. Please try again.";
const PIN_MESSAGE = "We couldn't save the PIN just now. Please try again.";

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
    return <DashboardSkeleton />;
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
    <ParentFrame
      header={{
        title: firstName ? `Hi, ${firstName}` : 'Hi',
        subtitle: 'Parent dashboard',
        right: <Button variant="secondary" onClick={signOutEverywhere}>Sign out</Button>,
      }}
    >
      <DashboardLayout
        main={
          <div className="space-y-3">
            <SectionTitle link={{ label: 'Add child', href: '/parent/add-child' }}>Your children</SectionTitle>

            {children.length === 0 ? (
              <EmptyState
                icon="child"
                title="No children yet"
                line="Add your child to get started"
                action={{ label: 'Add a child', href: '/parent/add-child' }}
              />
            ) : (
              <ChildGrid>
                {children.map((child) => (
                  <ChildCard
                    key={child.id}
                    child={child}
                    monetized={MONETIZATION_ENABLED}
                    busy={busyId === child.id}
                    confirming={confirmId === child.id}
                    removeError={confirmId === child.id ? removeError : null}
                    pinEditing={pinEditId === child.id}
                    pinValue={pinValue}
                    pinBusy={pinBusy}
                    pinMsg={pinMsg && pinMsg.childId === child.id ? pinMsg : null}
                    loginFailed={loginError === child.id}
                    onPractise={() => loginAsChild(child.id, child.name, child.grade)}
                    onOpenPin={() => { setPinEditId(child.id); setPinValue(''); setPinMsg(null); }}
                    onPinChange={(pin) => { setPinValue(pin); setPinMsg(null); }}
                    onSavePin={() => saveChildPin(child.id)}
                    onCancelPin={() => { setPinEditId(null); setPinValue(''); setPinMsg(null); }}
                    onAskRemove={() => { setConfirmId(child.id); setRemoveError(null); }}
                    onConfirmRemove={() => removeChild(child.id)}
                    onCancelRemove={() => { setConfirmId(null); setRemoveError(null); }}
                  />
                ))}
              </ChildGrid>
            )}
          </div>
        }
        side={<DashboardSide monetized={MONETIZATION_ENABLED} showAdd={children.length > 0} />}
      />
    </ParentFrame>
  );
}
