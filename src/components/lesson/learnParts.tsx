import type { ReactNode } from 'react';
import Sparky from '@/components/Sparky';
import type { SparkyMood } from '@/components/Sparky';
import Card from '@/components/ui/Card';

// Small parts shared by the Learn sub-pages (lessons, hands-on, concept trainer,
// examples, stories, strategies, mistakes, concept map). They are built from the
// shared screen parts and the design tokens only. No hooks, so server and client
// components can both render them.

/** Sparky's hello at the top of a list page: one line of what it is, one of how it works. */
export function SparkyIntro({ title, line, mood = 'happy' }: { title: ReactNode; line?: ReactNode; mood?: SparkyMood }) {
  return (
    <Card>
      <div className="flex items-start gap-3">
        <div className="shrink-0"><Sparky mood={mood} size={48} /></div>
        <div className="min-w-0">
          <p className="font-display text-title text-ink">{title}</p>
          {line ? <p className="text-label text-ink-muted mt-1">{line}</p> : null}
        </div>
      </div>
    </Card>
  );
}

/** One choice in a row of filters (a grade, a category). 48px tall; says whether it is chosen. */
export function FilterChip({
  selected,
  onClick,
  emoji,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  emoji?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`min-h-[48px] px-4 rounded-full text-label font-extrabold border-2 shrink-0 transition-colors flex items-center gap-1.5 ${
        selected ? 'bg-action text-white border-ink' : 'bg-card text-ink border-line hover:border-ink'
      }`}
    >
      {emoji ? <span aria-hidden="true">{emoji}</span> : null}
      {children}
    </button>
  );
}

/** A row of filter chips that wraps (or scrolls sideways with `scroll`). */
export function FilterRow({ label, scroll = false, children }: { label: string; scroll?: boolean; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className={`flex gap-2 ${scroll ? 'overflow-x-auto pb-1' : 'flex-wrap'}`}>
      {children}
    </div>
  );
}

/** The arrow at the end of a card that opens and closes. */
export function OpenChevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`shrink-0 text-ink-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path d="M5 9l7 7 7-7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The arrow at the end of a row that goes somewhere. */
export function GoChevron() {
  return (
    <svg className="shrink-0 text-ink-muted" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export type NoteTone = 'soft' | 'plain' | 'success' | 'retry' | 'hint';

const NOTE_TONE: Record<NoteTone, string> = {
  soft: 'bg-soft border-line',
  plain: 'bg-card border-line',
  success: 'bg-success-soft border-success',
  retry: 'bg-retry-soft border-retry',
  hint: 'bg-hint border-dashed border-hint-ink',
};
const NOTE_LABEL: Record<NoteTone, string> = {
  soft: 'text-ink-muted',
  plain: 'text-ink-muted',
  success: 'text-success',
  retry: 'text-retry',
  hint: 'text-hint-ink',
};

/** A labelled box inside an opened card: "When to use", "Sparky says", "How to fix it". */
export function Note({
  label,
  tone = 'soft',
  emoji,
  sparky,
  children,
}: {
  label?: string;
  tone?: NoteTone;
  emoji?: string;
  /** Shows Sparky at the start instead of an emoji. */
  sparky?: SparkyMood;
  children: ReactNode;
}) {
  return (
    <div className={`rounded-control border-2 p-3 flex items-start gap-2.5 ${NOTE_TONE[tone]}`}>
      {sparky ? <div className="shrink-0"><Sparky mood={sparky} size={32} /></div> : null}
      {emoji && !sparky ? <span className="shrink-0 text-body leading-none mt-0.5" aria-hidden="true">{emoji}</span> : null}
      <div className="flex-1 min-w-0">
        {label ? <p className={`text-caption ${NOTE_LABEL[tone]}`}>{label}</p> : null}
        <div className={`text-label text-ink ${label ? 'mt-0.5' : ''}`}>{children}</div>
      </div>
    </div>
  );
}
