'use client';

import { MS_PER_DAY } from '@/lib/timeConstants';
import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import VoicePicker from '@/components/voice/VoicePicker';
import { getTopicsForGrade } from '@/data/topicTree';
import { logError } from '@/lib/logger';
import { useStudent } from '@/components/shell/StudentProvider';
import { resolveStudentId } from '@/components/shell/restoreStudentId';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import { chosenLabel, chosenNames, chosenTopics } from '@/lib/student/profileView';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import ListRow from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';

// ── Sub-components ────────────────────────────────────────────────────────────

// A text box: 48px tall, and it keeps the app's focus outline (never `outline-none`).
const INPUT_CLASS =
  'w-full mt-1.5 min-h-[48px] bg-card border-2 border-line rounded-control px-3 py-2 text-body text-ink placeholder:text-ink-muted focus:border-action';
const FIELD_LABEL_CLASS = 'block text-label font-extrabold text-ink';
/** A choice chip (a goal, a grade, a topic): 48px tall, filled when chosen. */
const CHOICE_CLASS = 'min-h-[48px] rounded-control border-2 text-label font-extrabold transition-colors';
const CHOICE_ON = 'bg-action border-ink text-white';
const CHOICE_OFF = 'bg-soft border-line text-ink hover:border-ink';

function Toggle({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      onClick={onToggle}
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className="min-w-[48px] min-h-[48px] flex items-center justify-center shrink-0"
    >
      <span
        aria-hidden="true"
        className={`relative block w-12 h-7 rounded-full border-2 border-ink transition-colors ${on ? 'bg-action' : 'bg-soft'}`}
      >
        <span
          className={`absolute left-0 top-0.5 w-5 h-5 rounded-full bg-card border-2 border-ink transition-transform ${
            on ? 'translate-x-[22px]' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  );
}

function PillSelector<T extends string | number>({
  options, value, onChange, label, name,
}: { options: T[]; value: T; onChange: (v: T) => void; label: (v: T) => ReactNode; name: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={name}>
      {options.map((opt) => (
        <button
          key={String(opt)}
          type="button"
          onClick={() => onChange(opt)}
          aria-pressed={value === opt}
          className={`px-4 ${CHOICE_CLASS} ${value === opt ? CHOICE_ON : CHOICE_OFF}`}
        >
          {label(opt)}
        </button>
      ))}
    </div>
  );
}

interface PickTopic {
  id: string;
  name: string;
  emoji: string;
}

/**
 * A list of topic chips that stays closed until the child asks for it: closed,
 * it is one row with a count ("3 chosen") and the first few names.
 */
function TopicPicker({
  emoji, title, topics, chosenIds, onToggle, chosenClass,
}: {
  emoji: string;
  title: string;
  topics: PickTopic[];
  chosenIds: string[];
  onToggle: (topicId: string) => void;
  /** Colours of a chosen chip. */
  chosenClass: string;
}) {
  const [open, setOpen] = useState(false);
  const chosen = chosenTopics(chosenIds, topics);
  const names = chosenNames(chosen);
  return (
    <Card as="section" aria-label={title}>
      <div className="flex items-center gap-3">
        <span className="text-2xl shrink-0" aria-hidden="true">{emoji}</span>
        <div className="flex-1 min-w-0">
          <h3 className="font-display text-title text-ink">{title}</h3>
          <p className="text-label text-ink-muted">{chosenLabel(chosen.length)}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="shrink-0 min-h-[48px] px-4 rounded-full border-2 border-line bg-soft text-label font-extrabold text-action hover:border-ink"
        >
          {open ? 'Done' : 'Edit'}
          <span className="sr-only">{`: ${title}`}</span>
        </button>
      </div>
      {!open && names ? <p className="text-caption text-ink-muted mt-2">{names}</p> : null}
      {open && (
        <div className="flex flex-wrap gap-2 mt-3">
          {topics.map((t) => {
            const isOn = chosenIds.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onToggle(t.id)}
                aria-pressed={isOn}
                className={`flex items-center gap-1.5 px-3 min-h-[48px] rounded-full border-2 text-label font-extrabold text-left transition-colors ${
                  isOn ? chosenClass : CHOICE_OFF
                }`}
              >
                <span aria-hidden="true">{t.emoji}</span>
                <span>{t.name}</span>
                {isOn && <span aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}

const LEAGUE_TIER_NAMES = ['', 'Bronze', 'Silver', 'Gold', 'Diamond', 'Champion'];
const LEAGUE_TIER_EMOJIS = ['', '🥉', '🥈', '🥇', '💎', '👑'];
const PRACTICE_TIMES: Array<{ value: string; label: string; emoji: string }> = [
  { value: 'morning', label: 'Morning', emoji: '🌅' },
  { value: 'afternoon', label: 'Afternoon', emoji: '☀️' },
  { value: 'evening', label: 'Evening', emoji: '🌙' },
];

// ── Page ──────────────────────────────────────────────────────────────────────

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
    shellStudent && shellStudent.avatarColor ? shellStudent.avatarColor : '#3B82F6',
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

  // Parent settings
  const [parentEmail,    setParentEmail]    = useState('');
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
          setAvatarColor(s.avatarColor ?? '#3B82F6');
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
          setParentEmail(s.parentEmail ?? '');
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

  async function saveParentContact() {
    setSavingContact(true);
    // Only the email: no phone number is collected (owner decision), so none is shown or sent.
    const saved = await patchStudent({ parentEmail: parentEmail.trim() });
    if (saved.ok) {
      localStorage.setItem('mathspark_parent_email', parentEmail.trim());
    }
    setSavingContact(false);
    showToast(saved.ok ? 'Email saved ✓' : saved.error, saved.ok);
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

  // Runs only after "Yes, change" (see the "For parents" section).
  async function changeGrade(g: number) {
    setSavingGrade(true);
    const saved = await patchStudent({ grade: g, focusTopics: [], confidentTopics: [] });
    setSavingGrade(false);
    setPendingGrade(null);
    if (!saved.ok) { showToast(saved.error, false); return; }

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
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="My profile" onBack={goBack} />
        <div className="max-w-lg mx-auto px-4 pt-4">
          <EmptyState
            mood="thinking"
            title="Sparky could not find your profile"
            line="Check your connection and try again."
            action={{ label: 'Try again', onClick: () => window.location.reload() }}
          />
        </div>
      </div>
    );
  }

  // ── Loading ───────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="My profile" onBack={goBack} />
        <div className="max-w-lg mx-auto px-4 pt-4">
          <LoadingState rows={4} shape="card" label="Getting your profile ready" />
        </div>
      </div>
    );
  }

  const initial    = name ? name[0].toUpperCase() : '?';
  const tierName   = LEAGUE_TIER_NAMES[leagueTier] ?? 'Bronze';
  const tierEmoji  = LEAGUE_TIER_EMOJIS[leagueTier] ?? '🥉';
  const memberSince = createdAt
    ? new Date(createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : '';

  // Every exam chapter of the child's grade (the "extra practice" pools are left out).
  const gradeTopics = getTopicsForGrade(grade).filter((t) => !t.extra);

  const examDaysLeft = examDate
    ? Math.max(0, Math.ceil((new Date(examDate).getTime() - Date.now()) / MS_PER_DAY))
    : null;

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="My profile" onBack={goBack} />

      {/* ── Toast ─────────────────────────────────────────────────────────── */}
      {toast && (
        <div
          role="status"
          className={`fixed top-4 left-[calc(50%_+_var(--shell-left,0px)_/_2)] -translate-x-1/2 z-[80] px-5 py-3 rounded-full border-2 border-ink shadow-hard-sm font-extrabold text-label text-white animate-pop-in pointer-events-none ${toast.ok ? 'bg-success' : 'bg-retry'}`}
        >
          {toast.msg}
        </div>
      )}

      {/* ── Edit name ─────────────────────────────────────────────────────── */}
      {editingName && (
        <div className="fixed inset-0 bg-ink/60 z-[70] flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-name-title"
            className="bg-card rounded-card border-2 border-ink p-6 w-full max-w-xs shadow-hard-lg animate-pop-in space-y-4"
          >
            <h2 id="profile-name-title" className="font-display text-title text-ink">Change your name</h2>
            <div>
              <label htmlFor="profile-name" className={FIELD_LABEL_CLASS}>Your name</label>
              <input
                id="profile-name"
                type="text" autoFocus value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && saveName()}
                placeholder="First name"
                className={INPUT_CLASS}
                maxLength={30}
              />
            </div>
            <div>
              <label htmlFor="profile-leaderboard-name" className={FIELD_LABEL_CLASS}>Leaderboard name</label>
              <input
                id="profile-leaderboard-name"
                type="text" value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                placeholder="Up to 20 letters"
                className={INPUT_CLASS}
                maxLength={20}
              />
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setEditingName(false)}>Cancel</Button>
              <Button full onClick={saveName}>Save</Button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4 animate-fade-in">

        {/* ════ The child's own things ════════════════════════════════════ */}

        {/* ── Me ──────────────────────────────────────────────────────────── */}
        <Card as="section" aria-label="Me">
          <div className="flex items-center gap-4">
            {/* The avatar colour is the child's own (stored as a colour value), so it has to be set inline. */}
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center text-3xl font-extrabold text-white border-2 border-ink shrink-0"
              style={{ backgroundColor: avatarColor }}
              aria-hidden="true"
            >
              {initial}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-display text-heading text-ink truncate">{name}</p>
              <p className="text-label text-ink-muted">
                {`Grade ${grade}`}{city ? ` · ${city}` : ''}
              </p>
              <p className="text-caption text-ink-muted mt-0.5">
                <span aria-hidden="true">{tierEmoji} </span>{`${tierName} league`}
                {streakDays > 0 && (
                  <>
                    {' · '}
                    <span aria-hidden="true">🔥 </span>
                    {`${streakDays} day streak`}
                  </>
                )}
              </p>
              {memberSince && (
                <p className="text-caption text-ink-muted">{`Here since ${memberSince}`}</p>
              )}
            </div>
          </div>
          <div className="mt-3">
            <Button variant="secondary" onClick={() => setEditingName(true)}>
              <span aria-hidden="true">✏️ </span>Change my name
            </Button>
          </div>
        </Card>

        {/* ── My exam and goals ───────────────────────────────────────────── */}
        <SectionTitle>My exam and goals</SectionTitle>

        <Card as="section" aria-label="My exam">
          <div className="space-y-3">
            <div>
              <label htmlFor="profile-exam-name" className={FIELD_LABEL_CLASS}>Exam name</label>
              <input
                id="profile-exam-name"
                type="text" value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="For example IPM 2027"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="profile-exam-date" className={FIELD_LABEL_CLASS}>Exam date</label>
              <input
                id="profile-exam-date"
                type="date" value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className={INPUT_CLASS}
              />
              {examDaysLeft !== null && (
                <p className="text-caption text-ink-muted mt-1">
                  <span aria-hidden="true">📅 </span>
                  {examDaysLeft === 1 ? '1 day to go' : `${examDaysLeft} days to go`}
                </p>
              )}
            </div>
            <div>
              <p id="profile-target-score" className={`${FIELD_LABEL_CLASS} mb-1.5`}>My target score (out of 40)</p>
              <div className="flex gap-2" role="group" aria-labelledby="profile-target-score">
                {[25, 30, 35, 38].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setTargetScore(s)}
                    aria-pressed={targetScore === s}
                    className={`flex-1 ${CHOICE_CLASS} ${targetScore === s ? CHOICE_ON : CHOICE_OFF}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <Button onClick={saveExam} loading={savingExam}>Save my exam</Button>
          </div>
        </Card>

        <Card as="section" aria-label="My goals">
          <div className="space-y-4">
            <div>
              <p className={`${FIELD_LABEL_CLASS} mb-1.5`}>How long I practise each day</p>
              <PillSelector
                name="How long I practise each day"
                options={[10, 20, 30, 45]}
                value={dailyGoalMins}
                onChange={updateDailyGoal}
                label={(v) => `${v} min`}
              />
            </div>
            <div>
              <p className={`${FIELD_LABEL_CLASS} mb-1.5`}>How long one practice lasts</p>
              <PillSelector
                name="How long one practice lasts"
                options={[5, 10, 15, 25]}
                value={sessionLengthMins}
                onChange={updateSessionLength}
                label={(v) => `${v} min`}
              />
            </div>
            <div>
              <p className={`${FIELD_LABEL_CLASS} mb-1.5`}>My best time to practise</p>
              <PillSelector
                name="My best time to practise"
                options={PRACTICE_TIMES.map((t) => t.value)}
                value={preferredPracticeTime}
                onChange={updatePracticeTime}
                label={(v) => {
                  const time = PRACTICE_TIMES.find((t) => t.value === v);
                  return time ? <>{time.label} <span aria-hidden="true">{time.emoji}</span></> : v;
                }}
              />
            </div>
          </div>
        </Card>

        {/* ── Sound and Sparky's voice (kept on this device) ──────────────── */}
        <SectionTitle>Sound and Sparky&apos;s voice</SectionTitle>
        <Card as="section" aria-label="Sound and Sparky's voice">
          <p className="text-label text-ink-muted mb-3">Tap Listen to hear each voice, then pick your favourite.</p>
          <VoicePicker soundsOn={!muted} onSoundsOnChange={(on) => setSoundsOn(on)} />
        </Card>

        {/* ── Leaderboard ─────────────────────────────────────────────────── */}
        <SectionTitle>Leaderboard</SectionTitle>
        <Card as="section" aria-label="Leaderboard">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-2xl shrink-0" aria-hidden="true">🙈</span>
              <div className="min-w-0">
                <p className="font-display text-title text-ink">Hide me from the leaderboard</p>
                <p className="text-label text-ink-muted">
                  {hiddenFromLeaderboard ? 'Nobody can see your rank' : 'Others can see your rank'}
                </p>
              </div>
            </div>
            <Toggle on={hiddenFromLeaderboard} onToggle={toggleHidden} label="Hide me from the leaderboard" />
          </div>
        </Card>

        {/* ── My topics: closed until the child asks ──────────────────────── */}
        <SectionTitle>My topics</SectionTitle>
        <p className="text-label text-ink-muted">These help Sparky choose what you practise.</p>
        <TopicPicker
          emoji="📌"
          title="Topics I find hard"
          topics={gradeTopics}
          chosenIds={focusTopics}
          onToggle={toggleFocus}
          chosenClass="bg-hint border-hint-ink text-hint-ink"
        />
        <TopicPicker
          emoji="💪"
          title="Topics I'm confident in"
          topics={gradeTopics}
          chosenIds={confidentTopics}
          onToggle={toggleConfident}
          chosenClass="bg-success-soft border-success text-ink"
        />

        <ListRow href="/chat" emoji="💬" title="Chat with Sparky" sub="Ask about any maths question" />

        {/* ════ For parents: everything a grown-up looks after, together ══ */}
        <div className="pt-4 mt-2 border-t-2 border-line space-y-4">
          <div>
            <SectionTitle>For parents</SectionTitle>
            <p className="text-label text-ink-muted">Ask a grown-up to help with these.</p>
          </div>

          <Card as="section" aria-label="Parent email">
            <label htmlFor="profile-parent-email" className={FIELD_LABEL_CLASS}>Parent email</label>
            <p className="text-caption text-ink-muted">Used to sign in again on a new phone or computer.</p>
            <input
              id="profile-parent-email"
              type="email" value={parentEmail}
              onChange={(e) => setParentEmail(e.target.value)}
              placeholder="parent@email.com"
              autoComplete="email"
              className={INPUT_CLASS}
            />
            <div className="mt-3">
              <Button variant="secondary" onClick={saveParentContact} loading={savingContact}>Save email</Button>
            </div>
          </Card>

          <Card as="section" aria-label="Change grade">
            <p id="profile-grade" className={`${FIELD_LABEL_CLASS} mb-1.5`}>Change grade</p>
            <div className="grid grid-cols-4 gap-2" role="group" aria-labelledby="profile-grade">
              {[2, 3, 4, 5, 6, 7, 8, 9].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => { if (g !== grade) setPendingGrade(g); }}
                  aria-pressed={grade === g}
                  disabled={savingGrade}
                  className={`${CHOICE_CLASS} disabled:opacity-60 ${grade === g ? CHOICE_ON : CHOICE_OFF}`}
                >
                  {`Grade ${g}`}
                </button>
              ))}
            </div>
            {/* One tap must not switch the whole app to another grade: ask first. */}
            {pendingGrade !== null && (
              <div className="mt-3 rounded-control border-2 border-ink bg-soft p-3" role="alertdialog" aria-label="Change grade">
                <p className="font-display text-title text-ink">{`Change to Grade ${pendingGrade}?`}</p>
                <p className="text-label text-ink-muted mt-0.5">
                  {`Topics and practice will switch to Grade ${pendingGrade}. Everything done so far is kept.`}
                </p>
                <div className="flex gap-2 mt-3">
                  <Button full onClick={() => changeGrade(pendingGrade)} loading={savingGrade}>
                    Yes, change
                  </Button>
                  <Button variant="secondary" full onClick={() => setPendingGrade(null)} disabled={savingGrade}>
                    {`Keep Grade ${grade}`}
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {/* Subscription (only while payments are switched on) */}
          {MONETIZATION_ENABLED && (
            <ListRow href="/pricing" emoji="💳" title="Subscription" sub="See or change the plan" />
          )}

          <Button variant="secondary" full onClick={logout} loading={loggingOut}>
            Log out
          </Button>
        </div>

        <p className="text-center text-caption text-ink-muted py-2">{`MathSpark · Grade ${grade} maths`}</p>
      </div>
    </div>
  );
}
