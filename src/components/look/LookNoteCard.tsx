'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import Note from '@/components/ui/Note';
import { useLook } from '@/lib/look/LookProvider';
import LookChooserDialog from '@/components/look/LookChooserDialog';
import { CHOOSER_WORDS, lookNoteCookie } from '@/components/look/lookChoice';

/**
 * The one-time note on Home for a child who has not chosen a look yet
 * (design/looks/world/chooser.html, "Home, once"): "New: choose your look",
 * with "Choose my look" (opens the chooser) and "Not now" (hides the note for
 * good on this device: a one-word first-party cookie, see lookChoice.ts).
 * It goes away by itself once a look has been chosen anywhere (the chooser,
 * the Profile row, the sidebar switch). The server part (LookNote) decides
 * whether to draw it at all.
 */
export default function LookNoteCard({ className = '' }: { className?: string }) {
  const { chosen } = useLook();
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);

  function notNow() {
    try {
      document.cookie = lookNoteCookie(window.location.protocol === 'https:');
    } catch {
      // A browser that refuses cookies: the note still goes away for this visit.
    }
    setHidden(true);
  }

  // Keep the dialog mounted while it is open, even once a look is chosen in it.
  if ((hidden || chosen) && !open) return null;

  return (
    <>
      {hidden || chosen ? null : (
        <div className={`max-w-[560px] ${className}`}>
          <Note
            as="aside"
            aria-label={CHOOSER_WORDS.noteTitle}
            title={CHOOSER_WORDS.noteTitle}
            sparky="hello"
            sparkySize={56}
            actions={
              <>
                <Button onClick={() => setOpen(true)} aria-haspopup="dialog">
                  {CHOOSER_WORDS.noteChoose}
                </Button>
                <Button variant="secondary" onClick={notNow}>
                  {CHOOSER_WORDS.noteNotNow}
                </Button>
              </>
            }
          >
            {CHOOSER_WORDS.noteBody}
          </Note>
        </div>
      )}
      {open ? <LookChooserDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}
