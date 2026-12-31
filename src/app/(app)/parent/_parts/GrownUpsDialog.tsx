'use client';

import { useRef, useState, type ReactNode } from 'react';
import Button from '@/components/ui/Button';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import { GROWN_UPS_ONLY_LINE, GROWN_UPS_ONLY_TITLE } from '@/lib/parent/grownUpLock';
import Field, { FormMessage } from '../../auth/_parts/Field';
import ParentFrame from './ParentFrame';
import IconDisc from './IconDisc';

// "Grown-ups only": the small dialog that asks for the parent password before
// Manage children, a progress report or Add a child opens (the parent lock,
// src/lib/parent/grownUpLock.ts). Plain and warm; it says nothing about any
// child, so a child who lands here learns nothing about their brothers and
// sisters. Presentational: useGrownUpLock.ts sends the password.
// Keyboard: useDialogFocus (focus in, Tab kept inside, Escape cancels, focus back).

export interface GrownUpsDialogProps {
  /** The password is being checked. */
  busy: boolean;
  /** A plain line when it did not open (for example "That's not quite right. Please try again."). */
  message: string | null;
  onUnlock: (password: string) => void;
  onCancel: () => void;
}

export function GrownUpsDialog({ busy, message, onUnlock, onCancel }: GrownUpsDialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [password, setPassword] = useState('');
  useDialogFocus(ref, () => { if (!busy) onCancel(); });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!password || busy) return;
    onUnlock(password);
    // The password never stays in the box after a try.
    setPassword('');
  }

  return (
    <div className="fixed inset-0 bg-ink/60 z-[70] flex items-center justify-center p-4">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="grown-ups-title"
        aria-describedby="grown-ups-line"
        className="bg-card rounded-card border-outline border-line-strong p-6 w-full max-w-sm shadow-pop animate-card-pop focus:outline-none"
      >
        <div className="flex items-start gap-3">
          <IconDisc name="lock" size="sm" />
          <div className="min-w-0">
            <h2 id="grown-ups-title" className="font-display text-title text-ink">{GROWN_UPS_ONLY_TITLE}</h2>
            <p id="grown-ups-line" className="text-label text-ink-muted mt-1">{GROWN_UPS_ONLY_LINE}</p>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4 mt-4">
          <Field
            id="grown-ups-password"
            type="password"
            autoComplete="current-password"
            label="Parent password"
            value={password}
            onChange={setPassword}
            maxLength={128}
            required
          />
          <FormMessage>{message}</FormMessage>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
            <Button type="submit" full loading={busy} disabled={!password}>Open</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * A locked parent screen: the header and a quiet note behind the dialog, and
 * nothing else (no names, no numbers). When the dialog was cancelled and there
 * is nowhere to go back to, a button asks again.
 */
export function LockedParentScreen({
  title, right, asking, onAsk, dialog,
}: {
  title: string;
  /** The header's right-hand slot (Sign out). */
  right?: ReactNode;
  /** The password dialog is open. */
  asking: boolean;
  onAsk: () => void;
  dialog: GrownUpsDialogProps;
}) {
  return (
    <ParentFrame header={{ title, right }} width="narrow">
      <div className="pt-6 tab:pt-12 flex flex-col items-center text-center">
        <IconDisc name="lock" size="lg" />
        <p className="font-display text-title text-ink mt-3">{GROWN_UPS_ONLY_TITLE}</p>
        <p className="text-body text-ink-muted mt-1 max-w-sm">{GROWN_UPS_ONLY_LINE}</p>
        {!asking && (
          <div className="mt-6">
            <Button icon="lock" onClick={onAsk} aria-haspopup="dialog">Type the parent password</Button>
          </div>
        )}
      </div>
      {asking && <GrownUpsDialog {...dialog} />}
    </ParentFrame>
  );
}
