'use client';

import { useState } from 'react';
import { useLook, NotebookOnly } from '@/lib/look/LookProvider';
import { LOOKS, LOOK_NAMES, type Look } from '@/lib/look/looks';

/**
 * Developer check page for the look switch (src/lib/look/). Not the chooser: that
 * is a later phase. Needs no database and no sign-in. Closed in production unless
 * unlocked (the /dev layout).
 *
 * With LOOK_CHOOSER off the buttons do nothing and the page says so. With it on,
 * a tap sets data-look on <html> and on the app shell at once (no reload), and
 * POST /api/look keeps the choice in the ms_look cookie for the next visit.
 */

function Swatches({ label }: { label: string }) {
  return (
    <div className="rounded-card border-2 border-line-strong bg-card p-4 shadow-hard-sm space-y-2">
      <p className="font-display text-title text-ink">{label}</p>
      <div className="flex gap-2" aria-hidden="true">
        <span className="h-10 w-10 rounded-control bg-paper border border-line" />
        <span className="h-10 w-10 rounded-control bg-action" />
        <span className="h-10 w-10 rounded-control bg-success" />
        <span className="h-10 w-10 rounded-control bg-hint" />
        <span className="h-10 w-10 rounded-control bg-star" />
      </div>
    </div>
  );
}

function ForcedReport() {
  const { look, forced } = useLook();
  return (
    <p className="text-label text-ink-muted" data-testid="forced-look">
      Inside NotebookOnly: look {look}, forced {String(forced)}
    </p>
  );
}

export default function LookStoryPage() {
  const { look, chooserOn, setLook } = useLook();
  const [last, setLast] = useState<string>('');

  async function choose(next: Look) {
    const ok = await setLook(next);
    setLast(ok ? `Kept ${next}` : `Not kept (${next})`);
  }

  return (
    <div className="px-4 py-6 space-y-5">
      <div>
        <h1 className="font-display text-heading text-ink">Look switch</h1>
        <p className="text-label text-ink-muted">
          LOOK_CHOOSER is <strong data-testid="chooser-state">{chooserOn ? 'on' : 'off'}</strong>. Current look:{' '}
          <strong data-testid="current-look">{look}</strong> ({LOOK_NAMES[look]}).
        </p>
      </div>

      <div className="flex gap-3">
        {LOOKS.map((l) => (
          <button
            key={l}
            type="button"
            data-testid={`pick-${l}`}
            aria-pressed={look === l}
            onClick={() => void choose(l)}
            className="min-h-[48px] px-4 rounded-control border-2 border-[color:var(--fill-outline)] bg-card text-ink font-extrabold shadow-hard-sm active:scale-[0.98] transition-transform aria-pressed:bg-action aria-pressed:text-white"
          >
            {LOOK_NAMES[l]}
          </button>
        ))}
      </div>
      <p className="text-label text-ink-muted" data-testid="last-result">{last}</p>

      <Swatches label="Follows the child's look" />

      <NotebookOnly>
        <Swatches label="Always Notebook (NotebookOnly)" />
        <ForcedReport />
      </NotebookOnly>
    </div>
  );
}
