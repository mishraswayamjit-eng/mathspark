'use client';

import { MS_PER_DAY } from '@/lib/timeConstants';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import VoicePicker from '@/components/voice/VoicePicker';
import { getTopicsForGrade } from '@/data/topicTree';
import { logError } from '@/lib/logger';
import { useStudent } from '@/components/shell/StudentProvider';
import { resolveStudentId } from '@/components/shell/restoreStudentId';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import { maskEmail, type ParentContact } from '@/lib/parentEmail';
import { GRADE_LOCKED_LINE } from '@/lib/student/gradeChange';
import { TIER_NAMES } from '../leaderboard/LeagueParts';
import {
  ChatRow,
  ExamCard,
  GoalsCard,
  HideFromLeaderboardCard,
  MeCard,
  NameDialog,
  ParentsSection,
  ProfileFrame,
  ProfileLayout,
  ProfileSkeleton,
  ProfileToast,
  TopicPicker,
  type ParentEmailChange,
  type ParentEmailChangeResult,
} from './ProfileSections';
import SectionTitle from '@/components/ui/SectionTitle';
import LookRow from '@/components/look/LookRow';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';

// ── Page ──────────────────────────────────────────────────────────────────────

/** Before the profile has loaded, or when the reply has no usable `parentContact`. */
const NO_CONTACT: ParentContact = { email: null, byParentAccount: false, canAdd: false, canChange: false };

/** `parentContact` from GET /api/profile, read carefully. */
function readParentContact(raw: unknown): ParentContact {
  if (!raw || typeof raw !== 'object') return NO_CONTACT;
  const r = raw as { email?: unknown; byParentAccount?: unknown; canAdd?: unknown; canChange?: unknown };
  return {
    email: typeof r.email === 'string' && r.email ? r.email : null,
    byParentAccount: r.byParentAccount === true,
    canAdd: r.canAdd === true,
    canChange: r.canChange === true,
  };
}

export default function ProfilePage() {
  const router = useRouter();

  // Student meta — starts from the child the app shell loaded on the server, so
  // the first render is the same on the server and in the browser (reading
  // localStorage here made the two differ) and the header paints with real data.
  const { student: shellStudent, refresh: refreshShell } = useStudent();
  const [studentId,   setStudentId]   = useState(shellStudent ? shellStudent.id : '');
  const [name,        setName]        = useState(shellStudent ? shellStudent.name : '');
  const [grade,       setGrade]       = useState<number>(
    shellStudent && shellStudent.grade >= 2 && shellStudent.grade <= 9 ? shellStudent.grade : 4,
  );
  const [avatarColor, setAvatarColor] = useState(
    shellStudent && shellStudent.avatarColor ? shellStudent.avatarColor : 'var(--color-action)',
  );
  const [createdAt,   setCreatedAt]   = useState('');
  const [streakDays,  setStreakDays]  = useState(0);
  const [leagueTier,  setLeagueTier]  = useState(1);

  // Identity
  const [editingName,    setEditingName]    = useState(false);
  const [newName,        setNewName]        = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  // The leaderboard name the server holds ('' when none has been set).
  const [savedDisplayName, setSavedDisplayName] = useState('');
  // The grade a child tapped, waiting for "Yes, change" (null when not asking).
  const [pendingGrade,   setPendingGrade]   = useState<number | null>(null);
  const [savingGrade,    setSavingGrade]    = useState(false);
  const [city,           setCity]           = useState('');

  // Exam goals
  const [examName,    setExamName]    = useState('IPM 2027');
  const [examDate,    setExamDate]    = useState('');
  const [targetScore, setTargetScore] = useState<number | null>(null);
  const [savingExam,  setSavingExam]  = useState(false);

  // Preferences
  const [dailyGoalMins,          setDailyGoalMins]          = useState(20);
  const [sessionLengthMins,      setSessionLengthMins]      = useState(15);
  const [preferredPracticeTime,  setPreferredPracticeTime]  = useState('');
  const [muted,                  setMuted]                  = useState(false);
  const [hiddenFromLeaderboard,  setHiddenFromLeaderboard]  = useState(false);

  // Focus areas
  const [focusTopics,     setFocusTopics]     = useState<string[]>([]);
  const [confidentTopics, setConfidentTopics] = useState<string[]>([]);

  // Parent settings. The child sees the parent email on record (partly hidden).
  // A child with none at all gets a box to add one; a child who signed up alone
  // can change it with their PIN; a child linked to a parent account cannot.
  const [parentContact,  setParentContact]  = useState<ParentContact>(NO_CONTACT);
  const [newParentEmail, setNewParentEmail] = useState('');
  const [savingContact,  setSavingContact]  = useState(false);

  // UI
  const [loading,    setLoading]    = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [toast,   setToast]     = useState<{ msg: string; ok: boolean } | null>(null);

  function showToast(msg: string, ok: boolean) {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  }

  useEffect(() => {
    let cancelled = false;
    // An empty localStorage (iOS clears it) is not "signed out": ask the
    // session first, and only send a truly signed-out visitor to /start.
    resolveStudentId(shellStudent).then((who) => {
      if (cancelled) return;
      if (who.status === 'signed-out') { router.replace('/start'); return; }
      if (who.status === 'unknown') { setFetchError(true); setLoading(false); return; }
      setStudentId(who.id);
      loadProfile();
    });

    function loadProfile(): void {
      // Restore local prefs
      setMuted(localStorage.getItem('mathspark_muted') === 'true');
      // A phone number kept on this device by an older version of this page:
      // it is no longer collected, so it is no longer kept here either.
      localStorage.removeItem('mathspark_parent_whatsapp');
      // The parent email is no longer kept on the device either: the share sheet asks
      // the server, so a brother or sister on this device never sees another child's.
      localStorage.removeItem('mathspark_parent_email');

      // Fetch student data
      fetch('/api/profile', { cache: 'no-store' })
        .then((r) => {
          // Signed out (the session ran out): go and sign in again.
          if (r.status === 401 || r.status === 404) { router.replace('/student/login'); return null; }
          if (!r.ok) throw new Error("Fetch failed");
          return r.json();
        })
        .then((d) => {
          if (!d || cancelled) return;
          const s = d.student ?? d;
          setName(s.name ?? '');
          setNewName(s.name ?? '');
          setNewDisplayName(s.displayName ?? '');
          setSavedDisplayName(s.displayName ?? '');
          setGrade(s.grade ?? 4);
          setAvatarColor(s.avatarColor ?? 'var(--color-action)');
          setCreatedAt(s.createdAt ?? '');
          setStreakDays(d.stats?.streakDays ?? 0);
          setLeagueTier(s.currentLeagueTier ?? 1);
          setCity(s.city ?? '');
          setExamName(s.examName ?? 'IPM 2027');
          setExamDate(s.examDate ? s.examDate.split('T')[0] : '');
          setTargetScore(s.targetScore ?? null);
          setDailyGoalMins(s.dailyGoalMins ?? 20);
          setSessionLengthMins(s.sessionLengthMins ?? 15);
          setPreferredPracticeTime(s.preferredPracticeTime ?? '');
          setHiddenFromLeaderboard(s.hiddenFromLeaderboard ?? false);
          try { setFocusTopics(JSON.parse(s.focusTopics ?? '[]')); } catch { setFocusTopics([]); }
          try { setConfidentTopics(JSON.parse(s.confidentTopics ?? '[]')); } catch { setConfidentTopics([]); }
          setParentContact(readParentContact(d.parentContact));
          setLoading(false);
        })
        .catch((err) => {
          if (cancelled) return;
          logError('[profile] fetch student settings', err);
          setFetchError(true);
          setLoading(false);
        });
    }

    return () => { cancelled = true; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const NOT_SAVED = "That didn't save. Please try again.";

  // Saves fields and says whether the server kept them, so no screen claims a
  // save that did not happen. `error` is the server's own message when it sent one.
  async function patchStudent(fields: Record<string, unknown>): Promise<{ ok: boolean; status: number; error: string }> {
    if (!studentId) return { ok: false, status: 0, error: NOT_SAVED };
    try {
      const res = await fetch('/api/student', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields }),
      });
      if (res.ok) return { ok: true, status: res.status, error: '' };
      const body = await res.json().catch(() => null);
      const message = body && typeof body.error === 'string' && res.status < 500 && res.status !== 401
        ? body.error
        : NOT_SAVED;
      return { ok: false, status: res.status, error: message };
    } catch (err) {
      logError('[profile] save settings', err);
      return { ok: false, status: 0, error: NOT_SAVED };
    }
  }

  async function saveName() {
    const t = newName.trim();
    if (!t) return;
    // The name and the leaderboard name are saved apart: a leaderboard name
    // that is already taken must not stop the real name from changing.
    if (t !== name) {
      const saved = await patchStudent({ name: t });
      if (!saved.ok) { showToast(saved.error, false); return; }
      localStorage.setItem('mathspark_student_name', t);
      setName(t);
      refreshShell();
    }
    // An empty box leaves the leaderboard name as it is (league-mates then see the first name).
    const dn = newDisplayName.trim().slice(0, 20);
    if (dn && dn !== savedDisplayName) {
      const saved = await patchStudent({ displayName: dn });
      if (!saved.ok) {
        // Keep the box open so the child can pick another leaderboard name.
        showToast(saved.error, false);
        return;
      }
      setSavedDisplayName(dn);
    }
    setEditingName(false);
    showToast('Name updated ✓', true);
  }

  async function saveExam() {
    setSavingExam(true);
    // An empty date is sent as '' so the server clears it.
    const saved = await patchStudent({ examName, examDate, targetScore });
    setSavingExam(false);
    showToast(saved.ok ? 'Exam goal saved ✓' : saved.error, saved.ok);
  }

  // Only for a child with no parent email at all: once saved it can no longer
  // be changed here (the server refuses a change from a child too).
  async function addParentEmail() {
    const email = newParentEmail.trim();
    setSavingContact(true);
    // Only the email: no phone number is collected (owner decision), so none is shown or sent.
    const saved = await patchStudent({ parentEmail: email });
    setSavingContact(false);
    showToast(saved.ok ? 'Email saved ✓' : saved.error, saved.ok);
    if (saved.ok) {
      setParentContact({ email: maskEmail(email.toLowerCase()), byParentAccount: false, canAdd: false, canChange: true });
      setNewParentEmail('');
    }
  }

  // Only for a child who signed up alone (no parent account): a new parent email,
  // with the child's own PIN, which the server checks. The full address is never
  // shown back: the card keeps the partly hidden one.
  // A change that is not saved (a PIN that did not match, an address that is not
  // right) is said by the PIN box, in the form (ParentEmailCard); only a saved
  // change gets the toast.
  async function changeParentEmail(change: ParentEmailChange): Promise<ParentEmailChangeResult> {
    setSavingContact(true);
    const saved = await patchStudent({ parentEmail: change.email, currentPin: change.pin });
    setSavingContact(false);
    if (!saved.ok) return { ok: false, message: saved.error };
    showToast('Parent email changed ✓', true);
    setParentContact({ email: maskEmail(change.email.toLowerCase()), byParentAccount: false, canAdd: false, canChange: true });
    return { ok: true };
  }

  async function toggleHidden() {
    const next = !hiddenFromLeaderboard;
    setHiddenFromLeaderboard(next);
    const saved = await patchStudent({ hiddenFromLeaderboard: next });
    if (!saved.ok) { setHiddenFromLeaderboard(!next); showToast(saved.error, false); }
  }

  function setSoundsOn(on: boolean) {
    setMuted(!on);
    localStorage.setItem('mathspark_muted', String(!on));
  }

  // The choices below show at once and go back to what they were if the save does not go through.
  async function updateDailyGoal(mins: number) {
    const before = dailyGoalMins;
    setDailyGoalMins(mins);
    const saved = await patchStudent({ dailyGoalMins: mins });
    if (!saved.ok) { setDailyGoalMins(before); showToast(saved.error, false); }
  }

  async function updateSessionLength(mins: number) {
    const before = sessionLengthMins;
    setSessionLengthMins(mins);
    const saved = await patchStudent({ sessionLengthMins: mins });
    if (!saved.ok) { setSessionLengthMins(before); showToast(saved.error, false); }
  }

  async function updatePracticeTime(t: string) {
    const before = preferredPracticeTime;
    setPreferredPracticeTime(t);
    const saved = await patchStudent({ preferredPracticeTime: t });
    if (!saved.ok) { setPreferredPracticeTime(before); showToast(saved.error, false); }
  }

  async function toggleFocus(topicId: string) {
    const before = focusTopics;
    const next = focusTopics.includes(topicId)
      ? focusTopics.filter((t) => t !== topicId)
      : [...focusTopics, topicId];
    setFocusTopics(next);
    const saved = await patchStudent({ focusTopics: next });
    if (!saved.ok) { setFocusTopics(before); showToast(saved.error, false); }
  }

  async function toggleConfident(topicId: string) {
    const before = confidentTopics;
    const next = confidentTopics.includes(topicId)
      ? confidentTopics.filter((t) => t !== topicId)
      : [...confidentTopics, topicId];
    setConfidentTopics(next);
    const saved = await patchStudent({ confidentTopics: next });
    if (!saved.ok) { setConfidentTopics(before); showToast(saved.error, false); }
  }

  // Runs only after "Yes, change" with the child's PIN (see the "For parents"
  // section). Only for a child who signed up alone: the server refuses a child
  // linked to a parent account (src/lib/student/gradeChange.ts).
  async function changeGrade(g: number, pin: string): Promise<boolean> {
    setSavingGrade(true);
    const saved = await patchStudent({ grade: g, currentPin: pin, focusTopics: [], confidentTopics: [] });
    setSavingGrade(false);
    if (!saved.ok) {
      showToast(saved.error, false);
      // A PIN that did not match keeps the question open for another try.
      if (saved.status !== 403 || saved.error === GRADE_LOCKED_LINE) setPendingGrade(null);
      return false;
    }
    setPendingGrade(null);

    setGrade(g);
    setFocusTopics([]);
    setConfidentTopics([]);
    localStorage.setItem('mathspark_student_grade', String(g));
    // The topic list keeps a short-lived copy of the old grade on this device;
    // left alone it would put the old grade back.
    localStorage.removeItem(`mathspark_dashboard_${studentId}`);
    // Tell the rest of the app (Learn, the header) about the new grade now,
    // not after the next full page load.
    refreshShell();
    showToast(`Grade changed to ${g} ✓`, true);
    // Invalidate brain analytics so the new grade's topics are recomputed
    fetch('/api/brain/recompute', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    }).catch((err) => logError('[fetch]', err));
    return true;
  }

  // Profile has no tab of its own; it opens from the avatar in a page header,
  // so "back" returns to wherever the child came from.
  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push('/home');
  }

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    // End the session on the server first: clearing this device's storage alone
    // left the child signed in (the cookie lasts 30 days).
    let ended = false;
    try {
      const res = await fetch('/api/student/session', { method: 'DELETE' });
      ended = res.ok;
    } catch (err) {
      logError('[profile] log out', err);
    }
    if (!ended) {
      // Offline or a hiccup: stay signed in and say so, never half logged out.
      setLoggingOut(false);
      showToast("We couldn't log you out just now. Please try again.", false);
      return;
    }
    Object.keys(localStorage).filter((k) => k.startsWith('mathspark_')).forEach((k) => localStorage.removeItem(k));
    // A full page load, so nothing of this child stays in memory for the next person.
    window.location.href = '/start';
  }

  // ── Could not load ──────────────────────────────────────────────────────
  if (fetchError) {
    return (
      <ProfileFrame onBack={goBack}>
        <div className="max-w-[560px]">
          <EmptyState
            mood="thinking"
            title="Sparky could not find your profile"
            line="Check your connection and try again."
            action={{ label: 'Try again', onClick: () => window.location.reload() }}
          />
        </div>
      </ProfileFrame>
    );
  }

  // ── Loading ───────────────────────────────────────────────────────────────
  if (loading) {
    return <ProfileSkeleton onBack={goBack} />;
  }

  const tierName   = TIER_NAMES[leagueTier] ?? 'Bronze';
  const memberSince = createdAt
    ? new Date(createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : '';

  // Every exam chapter of the child's grade (the "extra practice" pools are left out).
  const gradeTopics = getTopicsForGrade(grade).filter((t) => !t.extra);

  const examDaysLeft = examDate
    ? Math.max(0, Math.ceil((new Date(examDate).getTime() - Date.now()) / MS_PER_DAY))
    : null;

  return (
    <ProfileFrame onBack={goBack}>
      <ProfileToast toast={toast} />

      {editingName && (
        <NameDialog
          newName={newName}
          onNewName={setNewName}
          newDisplayName={newDisplayName}
          onNewDisplayName={setNewDisplayName}
          onSave={saveName}
          onCancel={() => setEditingName(false)}
        />
      )}

      <div className="animate-fade-in">
        <ProfileLayout
          main={
            <>
              {/* ════ The child's own things ════ */}
              <MeCard
                name={name}
                grade={grade}
                city={city}
                tier={leagueTier}
                tierName={tierName}
                streakDays={streakDays}
                memberSince={memberSince}
                avatarColor={avatarColor}
                onEditName={() => setEditingName(true)}
              />

              <div className="pt-2"><SectionTitle>My exam and goals</SectionTitle></div>
              <ExamCard
                examName={examName}
                onExamName={setExamName}
                examDate={examDate}
                onExamDate={setExamDate}
                examDaysLeft={examDaysLeft}
                targetScore={targetScore}
                onTargetScore={setTargetScore}
                onSave={saveExam}
                saving={savingExam}
              />
              <GoalsCard
                dailyGoalMins={dailyGoalMins}
                onDailyGoal={updateDailyGoal}
                sessionLengthMins={sessionLengthMins}
                onSessionLength={updateSessionLength}
                practiceTime={preferredPracticeTime}
                onPracticeTime={updatePracticeTime}
              />

              {/* ── Sound and Sparky's voice (kept on this device) ── */}
              <div className="pt-2"><SectionTitle>Sound and Sparky&apos;s voice</SectionTitle></div>
              <Card as="section" aria-label="Sound and Sparky's voice">
                <p className="text-label text-ink-muted mb-3">Tap Listen to hear each voice, then pick your favourite.</p>
                <VoicePicker soundsOn={!muted} onSoundsOnChange={(on) => setSoundsOn(on)} />
              </Card>
            </>
          }
          side={
            <>
              {/* ── Leaderboard ── */}
              <SectionTitle>Leaderboard</SectionTitle>
              <HideFromLeaderboardCard hidden={hiddenFromLeaderboard} onToggle={toggleHidden} />

              {/* ── My topics: closed until the child asks ── */}
              <div className="pt-2">
                <SectionTitle>My topics</SectionTitle>
                <p className="text-label text-ink-muted">These help Sparky choose what you practise.</p>
              </div>
              <TopicPicker
                icon="flag"
                tone="hint"
                title="Topics I find hard"
                topics={gradeTopics}
                chosenIds={focusTopics}
                onToggle={toggleFocus}
                chosenClass="bg-hint border-hint-ink text-hint-ink"
              />
              <TopicPicker
                icon="star"
                tone="success"
                title="Topics I'm confident in"
                topics={gradeTopics}
                chosenIds={confidentTopics}
                onToggle={toggleConfident}
                chosenClass="bg-success-soft border-success text-ink"
              />

              {/* Notebook or Adventure (nothing while LOOK_CHOOSER is off) */}
              <LookRow />
              <ChatRow />

              {/* ════ For parents: everything a grown-up looks after, together ════ */}
              <ParentsSection
                parentContact={parentContact}
                newParentEmail={newParentEmail}
                onNewParentEmail={setNewParentEmail}
                onAddEmail={addParentEmail}
                onChangeEmail={changeParentEmail}
                savingContact={savingContact}
                grade={grade}
                gradeLocked={parentContact.byParentAccount}
                pendingGrade={pendingGrade}
                onPickGrade={setPendingGrade}
                onKeepGrade={() => setPendingGrade(null)}
                onChangeGrade={changeGrade}
                savingGrade={savingGrade}
                showSubscription={MONETIZATION_ENABLED}
                onLogout={logout}
                loggingOut={loggingOut}
              />

              <p className="text-center text-caption text-ink-muted py-2">{`MathSpark · Grade ${grade} maths`}</p>
            </>
          }
        />
      </div>
    </ProfileFrame>
  );
}
