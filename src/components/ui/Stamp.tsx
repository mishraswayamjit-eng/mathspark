import type { ReactNode } from 'react';
import Glyph, { type GlyphValue } from './Glyph';
import { topicFamily, topicFamilyClasses, type TopicFamily } from '@/data/topicColors';

// The rubber-stamp mark for "done" and "mastered": inked letters in a wobbly
// outlined box, set slightly crooked (the `.stamp` utility in globals.css). It
// takes its colour from the topic family it sits in (deep ink on the wash), or
// from `tone`. Sentence case: the text is shown exactly as given, never
// upper-cased by CSS.
//
//   <Stamp>Done</Stamp>                                ink
//   <Stamp topic="gr5_fractions">Mastered</Stamp>      fractions' deep orange on its wash
//   <Stamp tone="success" icon="check">Done</Stamp>
//   <Stamp tone="strong">Strong</Stamp>                the strong mastery band
//   <Stamp tilt={false}>Strong</Stamp>                 upright
//
// A stamp is a label, not a button. Keep it short (one or two words).
//
// In Adventure the same stamp is a ribbon: white words on the deep colour (the
// star tone: ink on gold), upright, with a notched tail; the `.stamp` look
// variables do it, so the props are the same in both looks. Do not give it a
// background class: in Adventure that would sit under white words.

export type StampTone = 'ink' | 'success' | 'action' | 'star' | 'strong';

const TONE: Record<StampTone, string> = {
  ink: '[--t-deep:var(--color-ink)] [--t-wash:var(--color-card)]',
  success: '[--t-deep:var(--color-success)] [--t-wash:var(--color-success-soft)]',
  action: '[--t-deep:var(--color-action)] [--t-wash:var(--color-action-soft)]',
  star: '[--t-deep:var(--color-hint-ink)] [--t-wash:var(--color-hint)] [--ribbon-fill:var(--color-sparky)] [--ribbon-ink:var(--color-ink)]',
  // The "strong" mastery band (scores, reports), never feedback.
  strong: '[--t-deep:var(--color-strong)] [--t-wash:var(--color-strong-soft)]',
};

export interface StampProps {
  children: ReactNode;
  /** Topic id or family: the stamp is in that family's colours. */
  topic?: string;
  family?: TopicFamily;
  /** A colour that is not a topic's. Ignored when `topic` or `family` is given. */
  tone?: StampTone;
  /** A small drawn icon before the word (an icon name or an element). */
  icon?: GlyphValue;
  /** Lean it -2deg (default true). */
  tilt?: boolean;
  className?: string;
}

export default function Stamp({ children, topic, family, tone, icon, tilt = true, className = '' }: StampProps) {
  const fam: TopicFamily | null = family ?? (topic !== undefined ? topicFamily(topic) : null);
  // With neither a family nor a tone, the stamp uses whatever .t-<family> it sits in (ink outside one).
  const colour = fam ? topicFamilyClasses(fam).scope : tone ? TONE[tone] : '';
  return (
    <span
      className={`stamp inline-flex items-center gap-1 ${colour} ${tilt ? '' : '[transform:none]'} ${className}`}
    >
      {icon ? <Glyph value={icon} size={16} className="[--icon-fill:transparent]" /> : null}
      {children}
    </span>
  );
}
