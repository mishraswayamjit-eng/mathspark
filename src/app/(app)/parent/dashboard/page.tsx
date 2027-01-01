'use client';

import { Suspense, useEffect, useState } from 'react';
import { logError } from '@/lib/logger';
import { useSession, signOut } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Button from '@/components/ui/Button';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import { TOO_MANY_TRIES } from '../../auth/_parts/messages';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import { displayName } from '@/lib/displayName';
import ParentFrame from '../_parts/ParentFrame';
import { ChildCard, ChildGrid, DashboardLayout, DashboardSide, DashboardSkeleton, type Child } from './parts';
import { Picker, PickerSkeleton } from './Picker';
import EditChildDialog from './EditChildDialog';
import { ChangeEmailDialog, SecondEmailDialog, SignInEmailsCard } from './SignInEmails';
import { useSignInEmails } from './useSignInEmails';
import { repliedLocked } from '@/lib/parent/grownUpLock';
import { LockedParentScreen } from '../_parts/GrownUpsDialog';
import { useGrownUpLock } from '../_parts/useGrownUpLock';

/** A plain message for a request that did not go through; the server's own text stays in the log. */
function plainMessage(status: number, fallback: string): string {
  return status === 429 ? TOO_MANY_TRIES : fallback;
}

const REMOVE_MESSAGE = "We couldn't remove this child just now. Please try again.";
const PIN_MESSAGE = "We couldn't save the PIN just now. Please try again.";
const EDIT_MESSAGE = "We couldn't save the change just now. Please try again.";

/** A plain message for each way an edit can be turned down; the server's own text stays in the log. */
function editMessage(status: number): string {
  if (status === 429) return TOO_MANY_TRIES;
  if (status === 400) return 'Please check the name and the grade.';
  if (status === 404) return "We couldn't find this child. Please refresh the page.";
  return EDIT_MESSAGE;
}

/** Where "Manage children" goes: this page, showing the cards. */
const MANAGE_HREF = '/parent/dashboard?view=manage';

// A signed-in parent with at least one child lands on "Who's practising?"
// (Picker); `?view=manage` (or no children yet) shows the cards. useSearchParams
// needs a Suspense boundary in the App Router.
//
// The parent lock (src/lib/parent/grownUpLock.ts): the picker needs no password
// (it is for the whole family), but the cards, the sign-in emails and every
// change do. While locked the server lists only names and grades, and this page
// shows "Grown-ups only" instead of the cards. Picking a child locks it again.
export default function ParentDashboardPage() {
  return (
    <Suspense fallback={<PickerSkeleton />}>
      <ParentDashboard />
    </Suspense>
  );
}

function ParentDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const managing = params?.get('view') === 'manage';
  const [children, setChildren] = useState<Child[]>([]);
  // Plans exist in this environment (PAYMENTS_PROVIDER): show "Your plan".
  const [plansOn, setPlansOn] = useState(false);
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
  // The child whose practice is opening (from the picker), if any.
  const [openingId, setOpeningId] = useState<string | null>(null);
  // "Edit": which child's dialog is open, and the save state.
  const [editId,     setEditId]     = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError,  setEditError]  = useState<string | null>(null);
  // The parent lock: `detailsOpen` once the server sent the cards' details (unlocked).
  const lock = useGrownUpLock();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [asking, setAsking] = useState(true);
  const relock = () => { setDetailsOpen(false); setAsking(true); lock.lock(); };
  // The "Sign-in emails" card (Manage children only, unlocked only).
  const emails = useSignInEmails(
    status === 'authenticated' && managing && detailsOpen && !lock.locked,
    lock.opened,
    relock,
  );

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/auth/login');
  }, [status, router]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/parent/children')
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((d) => {
        setChildren(d.children ?? []);
        setDetailsOpen(d.locked === false);
        setLoading(false);
      })
      .catch((err) => { logError('[parent/dashboard] fetch children', err); setLoading(false); });
  }, [status, lock.opened]);

  // Whether plans exist here (always false while payments are off, the default).
  useEffect(() => {
    if (status !== 'authenticated') return;
    let live = true;
    fetch('/api/parent/billing/mode', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { on: false }))
      .then((d: { on?: boolean }) => { if (live) setPlansOn(d.on === true); })
      .catch((err) => logError('[parent/dashboard] billing mode', err));
    return () => { live = false; };
  }, [status]);

  if (status === 'loading' || loading) {
    return managing ? <DashboardSkeleton /> : <PickerSkeleton />;
  }

  async function removeChild(childId: string) {
    setBusyId(childId);
    setRemoveError(null);
    try {
      const res = await fetch(`/api/parent/children/${childId}`, { method: 'DELETE' });
      if (await repliedLocked(res)) { relock(); return; }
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
      if (await repliedLocked(res)) { relock(); return; }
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

  // Change one child's first name and/or grade ("Edit" on a card).
  async function saveEdit(childId: string, edit: { name: string; grade: number }) {
    setEditSaving(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/parent/children/${childId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(edit),
      });
      if (await repliedLocked(res)) { relock(); return; }
      if (!res.ok) {
        logError('[parent/dashboard] edit child', new Error(`HTTP ${res.status}`));
        setEditError(editMessage(res.status));
        return;
      }
      setChildren((prev) => prev.map((c) => (c.id === childId ? { ...c, ...edit } : c)));
      // If this child's practice is open on this device, keep its copy in step.
      try {
        if (localStorage.getItem('mathspark_student_id') === childId) {
          localStorage.setItem('mathspark_student_name',  edit.name);
          localStorage.setItem('mathspark_student_grade', String(edit.grade));
        }
      } catch { /* storage unavailable */ }
      setEditId(null);
    } catch (err) {
      logError('[parent/dashboard] edit child', err);
      setEditError(EDIT_MESSAGE);
    } finally {
      setEditSaving(false);
    }
  }

  // Signing out as the parent also ends any child session started from here
  // ("Practice →"), so the next person on this device does not land in it.
  async function signOutEverywhere() {
    try {
      // Ends any child session and locks the grown-up area (both clear their cookies).
      await Promise.all([
        fetch('/api/student/session', { method: 'DELETE' }),
        fetch('/api/parent/unlock', { method: 'DELETE' }),
      ]);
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
    setOpeningId(childId);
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
      setOpeningId(null);
      return;
    }
    // Keep localStorage for UI display only
    localStorage.setItem('mathspark_student_id',    childId);
    localStorage.setItem('mathspark_student_name',  childName);
    localStorage.setItem('mathspark_student_grade', String(childGrade));
    router.push('/home');
  }

  const firstName = displayName(session?.user?.name?.trim().split(/\s+/)[0]);
  const signOutButton = <Button variant="secondary" onClick={signOutEverywhere}>Sign out</Button>;
  const editing = editId ? children.find((c) => c.id === editId) : undefined;

  // Manage children while locked: "Grown-ups only", and nothing about the children.
  if ((managing || children.length === 0) && (!detailsOpen || lock.locked)) {
    return (
      <LockedParentScreen
        title="Parent dashboard"
        right={signOutButton}
        asking={asking}
        onAsk={() => setAsking(true)}
        dialog={{
          busy: lock.busy,
          message: lock.message,
          onUnlock: (password) => { void lock.unlock(password); },
          // Back to "Who's practising?" when there is one; else stay here, locked.
          onCancel: () => { if (children.length > 0) router.push('/parent/dashboard'); else setAsking(false); },
        }}
      />
    );
  }

  if (!managing && children.length > 0) {
    return (
      <Picker
        parentName={firstName}
        kids={children}
        openingId={openingId}
        failedId={loginError}
        onPick={(child) => loginAsChild(child.id, child.name, child.grade)}
        manageHref={MANAGE_HREF}
        right={signOutButton}
      />
    );
  }

  return (
    <ParentFrame
      header={{
        title: firstName ? `Hi, ${firstName}` : 'Hi',
        subtitle: 'Parent dashboard',
        right: signOutButton,
        ...(children.length > 0 ? { backHref: '/parent/dashboard', backLabel: "Back to who's practising" } : {}),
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
                    onEdit={() => { setEditId(child.id); setEditError(null); }}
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
        side={
          <DashboardSide
            monetized={MONETIZATION_ENABLED}
            showAdd={children.length > 0}
            plan={plansOn}
            emails={
              <SignInEmailsCard
                data={emails.data}
                failed={emails.failed}
                notice={emails.notice}
                onEditSecond={() => emails.open('second')}
                onChangeAccount={() => emails.open('account')}
              />
            }
          />
        }
      />
      {editing && (
        <EditChildDialog
          key={editing.id}
          child={editing}
          saving={editSaving}
          error={editError}
          onSave={(edit) => saveEdit(editing.id, edit)}
          onCancel={() => { setEditId(null); setEditError(null); }}
        />
      )}
      {emails.data && emails.dialog === 'second' && (
        <SecondEmailDialog
          current={emails.data.secondEmails[0] ?? null}
          saving={emails.busy}
          error={emails.error}
          onSave={emails.saveSecond}
          onCancel={emails.close}
        />
      )}
      {emails.data && emails.dialog === 'account' && (
        <ChangeEmailDialog
          currentEmail={emails.data.accountEmail}
          sending={emails.busy}
          error={emails.error}
          onSend={emails.sendChange}
          onCancel={emails.close}
        />
      )}
    </ParentFrame>
  );
}
