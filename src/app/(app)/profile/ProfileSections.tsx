'use client';

import { useRef, useState, type ReactNode } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import Panes from '@/components/ui/Panes';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import ListRow from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';
import Icon, { type IconName, type IconTone } from '@/components/ui/Icon';
import TopicSticker from '@/components/ui/TopicSticker';
import { chosenLabel, chosenNames, chosenTopics } from '@/lib/student/profileView';
import {
  PARENT_EMAIL_ADD_LINE, PARENT_EMAIL_GROWN_UP_LINE, PARENT_EMAIL_OWN_PIN_LINE, type ParentContact,
} from '@/lib/parentEmail';
import { GRADE_GROWN_UP_LINE, GRADE_OWN_PIN_LINE } from '@/lib/student/gradeChange';
import SendProgressButton from '@/components/progress/SendProgressButton';
import { TierBadge, initialOnColour } from '../leaderboard/LeagueParts';
import { displayName } from '@/lib/displayName';

// The pieces of "My profile" (Notebook look), without the data loading and
// saving (page.tsx keeps all of that), so the dev story page can show them.
//
//   Phone     one column, as before: me, my exam and goals, sound, leaderboard,
//             my topics, chat, then everything for parents.
//   Tablet    two panes: me, my exam and goals and sound on the left; the
//             leaderboard switch, my topics, chat and "For parents" on the right.
//   Laptop    the same two panes, wider.
//
// Settings rows start with a drawn icon on a tile. Every label, group name and
// aria-label the tests and screen readers use is unchanged.

// A text box: 48px tall, and it keeps the app's focus outline (never `outline-none`).
export const INPUT_CLASS =
  'w-full mt-1.5 min-h-[48px] bg-card border-2 border-line rounded-control px-3 py-2 text-body text-ink placeholder:text-ink-muted focus:border-action';
export const FIELD_LABEL_CLASS = 'block text-label font-extrabold text-ink';
/** A choice chip (a goal, a grade, a topic): 48px tall, filled when chosen. */
export const CHOICE_CLASS = 'min-h-[48px] rounded-control border-2 text-label font-extrabold transition-colors';
export const CHOICE_ON = 'bg-action border-[color:var(--fill-outline)] text-white shadow-hard-xs';
export const CHOICE_OFF = 'bg-card border-line text-ink hover:border-line-strong';

/** A drawn icon on a small tile: how a settings row starts. */
export function RowIcon({ name, tone }: { name: IconName; tone: IconTone }) {
  return (
    <span className="w-12 h-12 rounded-tile border-2 border-[color:var(--card-line)] bg-soft grid place-items-center text-ink shrink-0" aria-hidden="true">
      <Icon name={name} size={28} tone={tone} />
    </span>
  );
}

// ── Frame and layout ──────────────────────────────────────────────────────────

export function ProfileFrame({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  return (
    <WidePage className="max-w-[1100px] min-h-screen pb-24 tab:pb-12">
      <PageHeader title="My profile" onBack={onBack} />
      <div className="px-4 pt-4 tab:pt-1">{children}</div>
    </WidePage>
  );
}

/** Two panes from `tab`; stacked (left pane first) on a phone. */
export function ProfileLayout({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <Panes
      main={<div className="space-y-4">{main}</div>}
      side={<div className="space-y-4">{side}</div>}
      tab="minmax(0,1fr) minmax(0,1fr)"
      lap="minmax(0,1.1fr) minmax(0,1fr)"
    />
  );
}

// ── Small controls ────────────────────────────────────────────────────────────

export function Toggle({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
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
        className={`relative block w-12 h-7 rounded-full border-2 border-line-strong transition-colors ${on ? 'bg-action' : 'bg-soft'}`}
      >
        <span
          className={`absolute left-0 top-0.5 w-5 h-5 rounded-full bg-card border-2 border-line-strong transition-transform motion-reduce:transition-none ${
            on ? 'translate-x-[22px]' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  );
}

export function PillSelector<T extends string | number>({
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

// ── Me ────────────────────────────────────────────────────────────────────────

export function MeCard({
  name, grade, city, tier, tierName, streakDays, memberSince, avatarColor, onEditName,
}: {
  name: string;
  grade: number;
  city: string;
  tier: number;
  tierName: string;
  streakDays: number;
  memberSince: string;
  /** The child's stored colour (any CSS colour). */
  avatarColor: string;
  onEditName: () => void;
}) {
  const initial = name ? name[0].toUpperCase() : '?';
  const chip = 'inline-flex items-center gap-1.5 min-h-[36px] pl-1.5 pr-3 py-1 bg-[color:var(--pill-surface)] border-2 border-[color:var(--card-line)] rounded-full text-caption font-extrabold text-ink';
  return (
    <Card as="section" pop aria-label="Me">
      <div className="flex items-center gap-4">
        {/* The avatar colour is the child's own (stored as a colour value), so it has to be set inline. */}
        <div
          className={`w-20 h-20 rounded-full flex items-center justify-center font-display text-display ${initialOnColour(avatarColor)} border-2 border-[color:var(--color-sticker-edge)] shadow-hard-sm shrink-0 tab:w-24 tab:h-24`}
          style={{ backgroundColor: avatarColor }}
          aria-hidden="true"
        >
          {initial}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-display text-heading text-ink truncate">{displayName(name)}</p>
          <p className="text-label text-ink-muted">
            {`Grade ${grade}`}{city ? ` · ${city}` : ''}
          </p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <span className={chip}>
              <TierBadge tier={tier} size={22} />
              <span>{`${tierName} league`}</span>
            </span>
            {streakDays > 0 && (
              <span className={chip}>
                <Icon name="streak" size={22} tone="sparky" />
                <span>{`${streakDays} day streak`}</span>
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" icon="edit" onClick={onEditName}>Change my name</Button>
        {memberSince && <p className="text-caption text-ink-muted">{`Here since ${memberSince}`}</p>}
      </div>
    </Card>
  );
}

// ── My exam ───────────────────────────────────────────────────────────────────

export function ExamCard({
  examName, onExamName, examDate, onExamDate, examDaysLeft, targetScore, onTargetScore, onSave, saving,
}: {
  examName: string;
  onExamName: (v: string) => void;
  examDate: string;
  onExamDate: (v: string) => void;
  examDaysLeft: number | null;
  targetScore: number | null;
  onTargetScore: (v: number) => void;
  onSave: () => void;
  saving: boolean;
}) {
  return (
    <Card as="section" aria-label="My exam">
      <div className="space-y-3">
        <div>
          <label htmlFor="profile-exam-name" className={FIELD_LABEL_CLASS}>Exam name</label>
          <input
            id="profile-exam-name"
            type="text" value={examName}
            onChange={(e) => onExamName(e.target.value)}
            placeholder="For example IPM 2027"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="profile-exam-date" className={FIELD_LABEL_CLASS}>Exam date</label>
          <input
            id="profile-exam-date"
            type="date" value={examDate}
            onChange={(e) => onExamDate(e.target.value)}
            className={INPUT_CLASS}
          />
          {examDaysLeft !== null && (
            <p className="text-caption text-ink-muted mt-1.5 flex items-center gap-1.5">
              <Icon name="calendar" size={20} tone="action" />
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
                onClick={() => onTargetScore(s)}
                aria-pressed={targetScore === s}
                className={`flex-1 ${CHOICE_CLASS} ${targetScore === s ? CHOICE_ON : CHOICE_OFF}`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <Button onClick={onSave} loading={saving}>Save my exam</Button>
      </div>
    </Card>
  );
}

// ── My goals ──────────────────────────────────────────────────────────────────

const PRACTICE_TIMES: Array<{ value: string; label: string }> = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
];

export function GoalsCard({
  dailyGoalMins, onDailyGoal, sessionLengthMins, onSessionLength, practiceTime, onPracticeTime,
}: {
  dailyGoalMins: number;
  onDailyGoal: (v: number) => void;
  sessionLengthMins: number;
  onSessionLength: (v: number) => void;
  practiceTime: string;
  onPracticeTime: (v: string) => void;
}) {
  return (
    <Card as="section" aria-label="My goals">
      <div className="space-y-4">
        <div>
          <p className={`${FIELD_LABEL_CLASS} mb-1.5`}>How long I practise each day</p>
          <PillSelector
            name="How long I practise each day"
            options={[10, 20, 30, 45]}
            value={dailyGoalMins}
            onChange={onDailyGoal}
            label={(v) => `${v} min`}
          />
        </div>
        <div>
          <p className={`${FIELD_LABEL_CLASS} mb-1.5`}>How long one practice lasts</p>
          <PillSelector
            name="How long one practice lasts"
            options={[5, 10, 15, 25]}
            value={sessionLengthMins}
            onChange={onSessionLength}
            label={(v) => `${v} min`}
          />
        </div>
        <div>
          <p className={`${FIELD_LABEL_CLASS} mb-1.5`}>My best time to practise</p>
          <PillSelector
            name="My best time to practise"
            options={PRACTICE_TIMES.map((t) => t.value)}
            value={practiceTime}
            onChange={onPracticeTime}
            label={(v) => PRACTICE_TIMES.find((t) => t.value === v)?.label ?? v}
          />
        </div>
      </div>
    </Card>
  );
}

// ── Leaderboard switch ────────────────────────────────────────────────────────

export function HideFromLeaderboardCard({ hidden, onToggle }: { hidden: boolean; onToggle: () => void }) {
  return (
    <Card as="section" aria-label="Leaderboard">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <RowIcon name="league" tone="star" />
          <div className="min-w-0">
            <p className="font-display text-title text-ink">Hide me from the leaderboard</p>
            <p className="text-label text-ink-muted">
              {hidden ? 'Nobody can see your rank' : 'Others can see your rank'}
            </p>
          </div>
        </div>
        <Toggle on={hidden} onToggle={onToggle} label="Hide me from the leaderboard" />
      </div>
    </Card>
  );
}

// ── Topic pickers ─────────────────────────────────────────────────────────────

export interface PickTopic {
  id: string;
  name: string;
  emoji: string;
}

/**
 * A list of topic chips that stays closed until the child asks for it: closed,
 * it is one row with a count ("3 chosen") and the first few names. Open, each
 * topic is a chip with its family sticker.
 */
export function TopicPicker({
  icon, tone, title, topics, chosenIds, onToggle, chosenClass,
}: {
  icon: IconName;
  tone: IconTone;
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
        <RowIcon name={icon} tone={tone} />
        <div className="flex-1 min-w-0">
          <h3 className="font-display text-title text-ink">{title}</h3>
          <p className="text-label text-ink-muted">{chosenLabel(chosen.length)}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="shrink-0 min-h-[48px] px-4 rounded-full border-2 border-line bg-card text-label font-extrabold text-action hover:border-line-strong"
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
                className={`flex items-center gap-2 pl-1.5 pr-3 py-1 min-h-[48px] rounded-full border-2 text-label font-extrabold text-left transition-colors ${
                  isOn ? chosenClass : CHOICE_OFF
                }`}
              >
                <TopicSticker topic={t.id} size="sm" tilt="none" quiet />
                <span>{t.name}</span>
                {isOn && <Icon name="check" size={20} className="[--icon-fill:transparent]" />}
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function ChatRow() {
  return <ListRow href="/chat" icon="chat" title="Chat with Sparky" sub="Ask about any maths question" />;
}

// ── For parents ───────────────────────────────────────────────────────────────

/**
 * The parent email on record, for the child to see but not change: a grown-up
 * changes it. Only a partly hidden copy reaches this screen (`s•••••@gmail.com`).
 * The one exception: a child with no parent email at all (older accounts) gets
 * a box to add one, since an email is the only way to sign in again.
 */
/** What the "Change" form on the parent email sends: the new address and the child's own PIN. */
export interface ParentEmailChange {
  email: string;
  pin: string;
}

/** What a try at changing the parent email came to: saved, or the kind line to show by the PIN box. */
export type ParentEmailChangeResult = { ok: true } | { ok: false; message: string };

export function ParentEmailCard({
  contact, newParentEmail, onNewParentEmail, onAddEmail, savingContact, onChangeEmail, startChanging = false,
}: {
  contact: ParentContact;
  newParentEmail: string;
  onNewParentEmail: (v: string) => void;
  onAddEmail: () => void;
  savingContact: boolean;
  /**
   * Only for a child who signed up alone (contact.canChange): saves a new
   * address with the child's PIN. When it is not saved, the kind line it
   * resolves with shows under the PIN box (never as a toast over the page).
   */
  onChangeEmail?: (change: ParentEmailChange) => Promise<ParentEmailChangeResult>;
  /** Developer stories: start with the change form open. */
  startChanging?: boolean;
}) {
  const [changing, setChanging] = useState(startChanging);
  const [changeEmail, setChangeEmail] = useState('');
  const [changePin, setChangePin] = useState('');
  // The kind line under the PIN box after a try that was not saved ('' for none).
  const [changeNote, setChangeNote] = useState('');

  if (contact.canAdd) {
    return (
      <Card as="section" aria-label="Parent email">
        <label htmlFor="profile-parent-email" className={FIELD_LABEL_CLASS}>Parent email</label>
        <p className="text-caption text-ink-muted">{PARENT_EMAIL_ADD_LINE}</p>
        <input
          id="profile-parent-email"
          type="email" value={newParentEmail}
          onChange={(e) => onNewParentEmail(e.target.value)}
          placeholder="parent@email.com"
          autoComplete="email"
          className={INPUT_CLASS}
        />
        <div className="mt-3">
          <Button variant="secondary" onClick={onAddEmail} loading={savingContact} icon="mail">Save email</Button>
        </div>
      </Card>
    );
  }

  const mayChange = contact.canChange && Boolean(onChangeEmail);
  const ready = changeEmail.trim() !== '' && /^\d{4}$/.test(changePin);

  async function submitChange(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || savingContact || !onChangeEmail) return;
    setChangeNote('');
    const saved = await onChangeEmail({ email: changeEmail.trim(), pin: changePin });
    // A PIN is never kept in the box after a try, right or not.
    setChangePin('');
    if (saved.ok) {
      setChanging(false);
      setChangeEmail('');
    } else {
      setChangeNote(saved.message);
    }
  }

  function cancelChange() {
    setChanging(false);
    setChangeEmail('');
    setChangePin('');
    setChangeNote('');
  }

  return (
    <Card as="section" aria-label="Parent email">
      <p className={FIELD_LABEL_CLASS}>Parent email</p>
      {contact.email ? (
        <p className="mt-1.5 flex items-center gap-2 text-body font-extrabold text-ink">
          <Icon name="lock" size={22} tone="action" />
          <span className="min-w-0 break-all">{contact.email}</span>
        </p>
      ) : null}
      <p className="text-caption text-ink-muted mt-1.5">Used to sign in again on a new phone or computer.</p>
      <p className="text-caption text-ink-muted">{mayChange ? PARENT_EMAIL_OWN_PIN_LINE : PARENT_EMAIL_GROWN_UP_LINE}</p>

      {mayChange && changing ? (
        <form onSubmit={submitChange} className="mt-3 space-y-3" aria-label="Change the parent email">
          <div>
            <label htmlFor="profile-new-parent-email" className={FIELD_LABEL_CLASS}>New parent email</label>
            <input
              id="profile-new-parent-email"
              type="email" value={changeEmail}
              onChange={(e) => { setChangeEmail(e.target.value); setChangeNote(''); }}
              placeholder="parent@email.com"
              autoComplete="off"
              maxLength={254}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="profile-parent-email-pin" className={FIELD_LABEL_CLASS}>Your 4-digit PIN</label>
            <input
              id="profile-parent-email-pin"
              type="password" inputMode="numeric" autoComplete="off"
              value={changePin}
              onChange={(e) => { setChangePin(e.target.value.replace(/\D/g, '').slice(0, 4)); setChangeNote(''); }}
              maxLength={4}
              aria-describedby={changeNote ? 'profile-parent-email-note' : undefined}
              className={INPUT_CLASS}
            />
            {/* Always present (empty when there is nothing to say), so a screen reader
                announces each new line. The retry role colour, with kind words. */}
            <p
              id="profile-parent-email-note"
              role="status"
              aria-live="polite"
              className={changeNote ? 'mt-1.5 text-label font-extrabold text-retry' : 'sr-only'}
            >
              {changeNote}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={savingContact} disabled={!ready} icon="mail">Save new email</Button>
            <Button variant="secondary" onClick={cancelChange} disabled={savingContact}>Cancel</Button>
          </div>
        </form>
      ) : null}

      {mayChange && !changing ? (
        <div className="mt-3">
          <Button variant="secondary" icon="edit" onClick={() => setChanging(true)} aria-label="Change the parent email">
            Change
          </Button>
        </div>
      ) : null}
      {contact.email ? (
        // On a phone, kept clear of the floating Ask Sparky button's lane at the
        // right edge (--shell-fab-lane, 0 where the button is not shown), less the
        // 34px this card's content already sits from the edge (page 16px, the
        // card's 2px outline and 16px padding), so the page can never scroll it
        // under the button.
        <div className="mt-3 mr-[max(0px,calc(var(--shell-fab-lane,0px)_-_34px))]">
          <SendProgressButton />
        </div>
      ) : null}
    </Card>
  );
}

export interface GradeCardProps {
  grade: number;
  /** The child belongs to a parent account: the grade is shown, and a grown-up changes it. */
  locked: boolean;
  pendingGrade: number | null;
  onPickGrade: (g: number) => void;
  onKeepGrade: () => void;
  /** Saves the grade with the child's PIN (the server checks it); resolves true when saved. */
  onChangeGrade: (g: number, pin: string) => Promise<boolean> | void;
  savingGrade: boolean;
}

/**
 * The child's grade (src/lib/student/gradeChange.ts). Linked to a parent account:
 * shown, with who can change it, and nothing to tap. Signed up alone: Grades 2 to
 * 9; picking one asks first, and "Yes, change" needs the child's own PIN.
 */
export function GradeCard({
  grade, locked, pendingGrade, onPickGrade, onKeepGrade, onChangeGrade, savingGrade,
}: GradeCardProps) {
  const [pin, setPin] = useState('');

  if (locked) {
    return (
      <Card as="section" aria-label="My grade">
        <p className={FIELD_LABEL_CLASS}>My grade</p>
        <p className="mt-1.5 flex items-center gap-2 text-body font-extrabold text-ink">
          <Icon name="lock" size={22} tone="action" />
          {`Grade ${grade}`}
        </p>
        <p className="text-caption text-ink-muted mt-1.5">{GRADE_GROWN_UP_LINE}</p>
      </Card>
    );
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (pendingGrade === null || !/^\d{4}$/.test(pin) || savingGrade) return;
    const tried = pin;
    // A PIN is never kept in the box after a try, right or not.
    setPin('');
    await onChangeGrade(pendingGrade, tried);
  }

  function keep() {
    setPin('');
    onKeepGrade();
  }

  return (
    <Card as="section" aria-label="Change grade">
      <p id="profile-grade" className={`${FIELD_LABEL_CLASS} mb-1.5`}>Change grade</p>
      <div className="grid grid-cols-4 gap-2" role="group" aria-labelledby="profile-grade">
        {[2, 3, 4, 5, 6, 7, 8, 9].map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => { if (g !== grade) onPickGrade(g); }}
            aria-pressed={grade === g}
            disabled={savingGrade}
            className={`${CHOICE_CLASS} disabled:opacity-60 ${grade === g ? CHOICE_ON : CHOICE_OFF}`}
          >
            {`Grade ${g}`}
          </button>
        ))}
      </div>
      <p className="text-caption text-ink-muted mt-2">{GRADE_OWN_PIN_LINE}</p>
      {/* One tap must not switch the whole app to another grade: ask first, with the child's PIN. */}
      {pendingGrade !== null && (
        <form
          onSubmit={confirm}
          className="mt-3 rounded-control border-2 border-[color:var(--card-line-strong)] bg-hint p-3"
          role="alertdialog"
          aria-label="Change grade"
        >
          <p className="font-display text-title text-hint-ink">{`Change to Grade ${pendingGrade}?`}</p>
          <p className="text-label text-hint-ink mt-0.5">
            {`Topics and practice will switch to Grade ${pendingGrade}. Everything done so far is kept.`}
          </p>
          <label htmlFor="profile-grade-pin" className={`${FIELD_LABEL_CLASS} mt-3`}>Your 4-digit PIN</label>
          <input
            id="profile-grade-pin"
            type="password" inputMode="numeric" autoComplete="off"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            maxLength={4}
            className={INPUT_CLASS}
          />
          <div className="flex flex-wrap gap-2 mt-3">
            <Button type="submit" full loading={savingGrade} disabled={pin.length !== 4} className="flex-1 basis-[10rem]">
              Yes, change
            </Button>
            <Button variant="secondary" full onClick={keep} disabled={savingGrade} className="flex-1 basis-[10rem]">
              {`Keep Grade ${grade}`}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

export function ParentsSection({
  parentContact, newParentEmail, onNewParentEmail, onAddEmail, savingContact, onChangeEmail, startChangingEmail,
  grade, gradeLocked = false, pendingGrade, onPickGrade, onKeepGrade, onChangeGrade, savingGrade,
  showSubscription, onLogout, loggingOut,
}: {
  parentContact: ParentContact;
  newParentEmail: string;
  onNewParentEmail: (v: string) => void;
  onAddEmail: () => void;
  savingContact: boolean;
  onChangeEmail?: (change: ParentEmailChange) => Promise<ParentEmailChangeResult>;
  startChangingEmail?: boolean;
  grade: number;
  /** The child belongs to a parent account: only a grown-up changes the grade (no buttons). */
  gradeLocked?: boolean;
  pendingGrade: number | null;
  onPickGrade: (g: number) => void;
  onKeepGrade: () => void;
  onChangeGrade: GradeCardProps['onChangeGrade'];
  savingGrade: boolean;
  showSubscription: boolean;
  onLogout: () => void;
  loggingOut: boolean;
}) {
  return (
    <div className="pt-4 mt-2 border-t-2 border-line space-y-4 tab:mt-4">
      <div className="flex items-center gap-3">
        <RowIcon name="parent" tone="action" />
        <div className="min-w-0">
          <SectionTitle>For parents</SectionTitle>
          <p className="text-label text-ink-muted">Ask a grown-up to help with these.</p>
        </div>
      </div>

      <ParentEmailCard
        contact={parentContact}
        newParentEmail={newParentEmail}
        onNewParentEmail={onNewParentEmail}
        onAddEmail={onAddEmail}
        savingContact={savingContact}
        onChangeEmail={onChangeEmail}
        startChanging={startChangingEmail}
      />

      <GradeCard
        grade={grade}
        locked={gradeLocked}
        pendingGrade={pendingGrade}
        onPickGrade={onPickGrade}
        onKeepGrade={onKeepGrade}
        onChangeGrade={onChangeGrade}
        savingGrade={savingGrade}
      />

      {/* Subscription (only while payments are switched on) */}
      {showSubscription && (
        <ListRow href="/pricing" icon="badge" title="Subscription" sub="See or change the plan" />
      )}

      <Button variant="secondary" full onClick={onLogout} loading={loggingOut}>
        Log out
      </Button>
    </div>
  );
}

// ── Overlays ──────────────────────────────────────────────────────────────────

/** The short saved / not saved message, centred on the content (beside the rail or sidebar). */
// The live region is always there (empty when there is no message), so screen
// readers announce each new message.
export function ProfileToast({ toast }: { toast: { msg: string; ok: boolean } | null }) {
  return (
    <div role="status" aria-live="polite">
      {toast ? (
        <div
          className={`fixed top-4 left-[calc(50%_+_var(--shell-left,0px)_/_2)] -translate-x-1/2 z-[80] max-w-[calc(100vw_-_32px)] px-5 py-3 rounded-full border-2 border-[color:var(--fill-outline)] shadow-hard-sm font-extrabold text-label text-white animate-slide-down pointer-events-none ${toast.ok ? 'bg-success' : 'bg-retry'}`}
        >
          {toast.msg}
        </div>
      ) : null}
    </div>
  );
}

export function NameDialog({
  newName, onNewName, newDisplayName, onNewDisplayName, onSave, onCancel,
}: {
  newName: string;
  onNewName: (v: string) => void;
  newDisplayName: string;
  onNewDisplayName: (v: string) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onCancel);
  return (
    <div className="fixed inset-0 bg-ink/60 z-[70] flex items-center justify-center p-4">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-name-title"
        className="bg-card rounded-card border-outline border-line-strong p-6 w-full max-w-sm shadow-pop animate-card-pop space-y-4 focus:outline-none"
      >
        <h2 id="profile-name-title" className="font-display text-title text-ink">Change your name</h2>
        <div>
          <label htmlFor="profile-name" className={FIELD_LABEL_CLASS}>Your name</label>
          <input
            id="profile-name"
            type="text" autoFocus value={newName}
            onChange={(e) => onNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onSave()}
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
            onChange={(e) => onNewDisplayName(e.target.value)}
            placeholder="Up to 20 letters"
            className={INPUT_CLASS}
            maxLength={20}
          />
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button full onClick={onSave}>Save</Button>
        </div>
      </div>
    </div>
  );
}

// ── Placeholder ───────────────────────────────────────────────────────────────

/** Getting the profile ready: the real panes, with placeholder cards in their places. */
export function ProfileSkeleton({ onBack }: { onBack: () => void }) {
  const block = 'bg-soft motion-safe:animate-pulse';
  const card = (h: string) => <div className={`bg-card rounded-card border-2 border-line p-4 ${h}`}><div className={`h-4 w-2/5 rounded-full ${block}`} /><div className={`h-3 w-3/4 rounded-full mt-3 ${block}`} /></div>;
  return (
    <ProfileFrame onBack={onBack}>
      <div role="status" aria-live="polite">
        <span className="sr-only">Getting your profile ready</span>
        <div aria-hidden="true">
          <ProfileLayout
            main={
              <>
                <div className="bg-card rounded-card border-2 border-line p-4 h-[184px] flex items-center gap-4">
                  <div className={`w-20 h-20 rounded-full shrink-0 ${block}`} />
                  <div className="flex-1 space-y-2.5">
                    <div className={`h-5 w-1/2 rounded-full ${block}`} />
                    <div className={`h-3.5 w-1/3 rounded-full ${block}`} />
                  </div>
                </div>
                {card('h-[300px]')}
              </>
            }
            side={
              <>
                {card('h-[88px]')}
                {card('h-[88px]')}
                {card('h-[88px]')}
              </>
            }
          />
        </div>
      </div>
    </ProfileFrame>
  );
}
