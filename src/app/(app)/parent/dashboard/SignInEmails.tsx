'use client';

import { useRef, useState, type ReactNode } from 'react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import LoadingState from '@/components/ui/LoadingState';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import {
  ACCOUNT_EMAIL_NOTE, ADD_CHILD_FIRST_LINE, CHANGE_EMAIL_CONTACT_LINE, CHANGE_EMAIL_HOW_LINE,
  MIXED_SECOND_EMAILS_LINE, NO_SECOND_EMAIL, SECOND_EMAIL_NOTE, SIGN_IN_EMAILS_LINE, SIGN_IN_EMAILS_TITLE,
  type SignInEmails,
} from '@/lib/parent/signInEmails';
import Field, { FormMessage } from '../../auth/_parts/Field';
import IconDisc from '../_parts/IconDisc';

// The "Sign-in emails" card in the side pane of "Manage children", and its two
// dialogs. Presentational: useSignInEmails.ts keeps the data and the requests.
// Keyboard in the dialogs: useDialogFocus (focus in, Tab kept inside, Escape
// closes, focus back). Rules and words: src/lib/parent/signInEmails.ts.

export interface SignInEmailsCardProps {
  /** null while loading. */
  data: SignInEmails | null;
  /** The emails could not be loaded. */
  failed?: boolean;
  /** A line after a change (for example "We've sent a link to ..."). */
  notice?: string | null;
  onEditSecond: () => void;
  onChangeAccount: () => void;
}

function Row({ label, value, muted, children }: { label: string; value: string; muted?: boolean; children?: ReactNode }) {
  return (
    <div className="py-3 first:pt-0 last:pb-0">
      <p className="text-label font-extrabold text-ink">{label}</p>
      <p className={`text-body [overflow-wrap:anywhere] ${muted ? 'text-ink-muted' : 'text-ink'}`}>{value}</p>
      {children}
    </div>
  );
}

export function SignInEmailsCard({ data, failed = false, notice = null, onEditSecond, onChangeAccount }: SignInEmailsCardProps) {
  const head = (
    <div className="flex items-start gap-3">
      <IconDisc name="mail" size="sm" />
      <div className="min-w-0">
        <h2 className="font-display text-title text-ink">{SIGN_IN_EMAILS_TITLE}</h2>
        <p className="text-label text-ink-muted">{SIGN_IN_EMAILS_LINE}</p>
      </div>
    </div>
  );

  if (!data) {
    return (
      <Card as="section" pad="lg" aria-label={SIGN_IN_EMAILS_TITLE}>
        {head}
        <div className="mt-4">
          {failed
            ? <p className="text-label text-ink-muted">We couldn&apos;t load the emails just now. Please refresh the page.</p>
            : <LoadingState rows={2} label="Getting your sign-in emails" />}
        </div>
      </Card>
    );
  }

  const seconds = data.secondEmails;
  const noChildren = data.childCount === 0;

  return (
    <Card as="section" pad="lg" aria-label={SIGN_IN_EMAILS_TITLE}>
      {head}
      <div className="mt-4 divide-y-2 divide-line">
        <Row label="Your email" value={data.accountEmail}>
          <p className="text-caption text-ink-muted mt-1">{ACCOUNT_EMAIL_NOTE}</p>
          {data.canChangeAccountEmail ? (
            <div className="mt-2">
              <Button variant="secondary" icon="edit" onClick={onChangeAccount} aria-haspopup="dialog" aria-label="Change your email">
                Change
              </Button>
            </div>
          ) : (
            <p className="text-caption text-ink-muted mt-1">{CHANGE_EMAIL_CONTACT_LINE}</p>
          )}
        </Row>

        <Row
          label="Second grown-up"
          value={seconds.length > 0 ? seconds.join(', ') : NO_SECOND_EMAIL}
          muted={seconds.length === 0}
        >
          <p className="text-caption text-ink-muted mt-1">
            {noChildren ? ADD_CHILD_FIRST_LINE : seconds.length > 1 ? MIXED_SECOND_EMAILS_LINE : SECOND_EMAIL_NOTE}
          </p>
          {!noChildren && (
            <div className="mt-2">
              <Button
                variant="secondary"
                icon={seconds.length > 0 ? 'edit' : 'mail'}
                onClick={onEditSecond}
                aria-haspopup="dialog"
                aria-label={seconds.length > 0 ? "Change the second grown-up's email" : "Add a second grown-up's email"}
              >
                {seconds.length > 0 ? 'Change' : 'Add'}
              </Button>
            </div>
          )}
        </Row>
      </div>

      {notice && (
        <p className="text-label font-bold text-success mt-3 flex items-start gap-1.5" role="status">
          <Icon name="check" size={20} tone="none" className="mt-0.5 shrink-0" />
          <span className="[overflow-wrap:anywhere]">{notice}</span>
        </p>
      )}
    </Card>
  );
}

// ─── Dialogs ─────────────────────────────────────────────────────────────────

function DialogFrame({ titleId, title, line, onClose, busy, children }: {
  titleId: string;
  title: string;
  line?: string;
  onClose: () => void;
  busy: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, () => { if (!busy) onClose(); });
  return (
    <div className="fixed inset-0 bg-ink/60 z-[70] flex items-center justify-center p-4">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="bg-card rounded-card border-outline border-line-strong p-6 w-full max-w-sm shadow-pop animate-card-pop focus:outline-none"
      >
        <h2 id={titleId} className="font-display text-title text-ink">{title}</h2>
        {line && <p className="text-label text-ink-muted mt-1">{line}</p>}
        {children}
      </div>
    </div>
  );
}

export interface SecondEmailDialogProps {
  /** The address on record, if there is one (the first, when the children differ). */
  current: string | null;
  saving: boolean;
  error: string | null;
  /** '' removes the address. */
  onSave: (email: string) => void;
  onCancel: () => void;
}

export function SecondEmailDialog({ current, saving, error, onSave, onCancel }: SecondEmailDialogProps) {
  const [email, setEmail] = useState(current ?? '');
  const trimmed = email.trim();
  const unchanged = trimmed.toLowerCase() === (current ?? '');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!trimmed || unchanged || saving) return;
    onSave(trimmed);
  }

  return (
    <DialogFrame
      titleId="second-email-title"
      title={current ? "Change the second grown-up's email" : "Add a second grown-up's email"}
      line="Your child can sign in again with this email too. Progress emails still go to you."
      onClose={onCancel}
      busy={saving}
    >
      <form onSubmit={submit} className="space-y-4 mt-4">
        <Field
          id="second-email"
          type="email"
          inputMode="email"
          autoComplete="off"
          label="Their email"
          value={email}
          onChange={setEmail}
          maxLength={254}
          required
        />
        <FormMessage>{error}</FormMessage>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
          <Button type="submit" full loading={saving} disabled={!trimmed || unchanged}>Save</Button>
        </div>
        {current && (
          <div className="flex justify-center">
            <Button variant="quiet" onClick={() => onSave('')} disabled={saving}>
              Remove this email
            </Button>
          </div>
        )}
      </form>
    </DialogFrame>
  );
}

export interface ChangeEmailDialogProps {
  currentEmail: string;
  sending: boolean;
  error: string | null;
  onSend: (change: { newEmail: string; password: string }) => void;
  onCancel: () => void;
}

export function ChangeEmailDialog({ currentEmail, sending, error, onSend, onCancel }: ChangeEmailDialogProps) {
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const trimmed = newEmail.trim();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!trimmed || !password || sending) return;
    onSend({ newEmail: trimmed, password });
  }

  return (
    <DialogFrame titleId="change-email-title" title="Change your email" line={CHANGE_EMAIL_HOW_LINE} onClose={onCancel} busy={sending}>
      <p className="text-label text-ink mt-3 [overflow-wrap:anywhere]">Now: {currentEmail}</p>
      <form onSubmit={submit} className="space-y-4 mt-4">
        <Field
          id="new-account-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          label="New email"
          value={newEmail}
          onChange={setNewEmail}
          maxLength={254}
          required
        />
        <Field
          id="change-email-password"
          type="password"
          autoComplete="current-password"
          label="Your password"
          help="To check it's you."
          value={password}
          onChange={setPassword}
          maxLength={128}
          required
        />
        <FormMessage>{error}</FormMessage>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={sending}>Cancel</Button>
          <Button type="submit" full loading={sending} disabled={!trimmed || !password}>Send link</Button>
        </div>
      </form>
    </DialogFrame>
  );
}
