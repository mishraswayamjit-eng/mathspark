import type { CSSProperties, ReactNode } from 'react';
import Sparky, { type SparkyMood } from '@/components/Sparky';

// The sticky note: yellow paper with one folded corner, for tips and for what
// Sparky says (home.html "Sparky says", the laptop sidebar tip). It is help,
// so it uses the hint colours (hint ink on hint yellow, 8.3 : 1). In Adventure
// the same note is a white speech card (ink on white, the soft card shadow, no
// fold, no tape, Nunito for `hand`): the --note-* look variables on `.note`.
//
//   <Note title="Sparky says" sparky="hello">You solved 8 equations yesterday.</Note>
//   <Note tape>Little and often wins.</Note>
//   <Note hand>about 20 minutes</Note>         (handwriting: margin notes only)
//   <Note sparky="kind" sparkySize={48} actions={<Button>Try it</Button>}>…</Note>
//
// Rules: at most one taped thing per pane. `hand` sets the text in the
// handwriting face (`font-hand`); never use it for anything a child must read
// to answer a question. On a background other than the paper, set `under` to
// that colour class's CSS colour so the folded corner matches, for example
// under="var(--color-card)".

export interface NoteProps {
  children: ReactNode;
  /** A bold first line in the display face ("Sparky says", "Tip"). */
  title?: ReactNode;
  /** Washi tape over the top edge: sunflower (`true`) or the topic colour (`'topic'`, inside a `.t-<family>`). */
  tape?: boolean | 'topic';
  /** Sets the text in the handwriting face. */
  hand?: boolean;
  /** Draws Sparky beside the note with this face (he says the note). */
  sparky?: SparkyMood;
  /** Sparky's size in px. Default 64. */
  sparkySize?: number;
  /** What is behind the note, for the folded corner. Default the paper. */
  under?: string;
  /** Buttons under the words (one or two), in a row that wraps. */
  actions?: ReactNode;
  as?: 'div' | 'aside' | 'section';
  className?: string;
  'aria-label'?: string;
}

export default function Note({
  children,
  title,
  tape = false,
  hand = false,
  sparky,
  sparkySize = 64,
  under,
  actions,
  as = 'div',
  className = '',
  ...rest
}: NoteProps) {
  const Tag = as;
  const tapeClass = tape === 'topic' ? 'tape t2' : tape ? 'tape' : '';
  const note = (
    <Tag
      className={`note ${tapeClass} ${sparky ? 'flex-1 min-w-0' : ''} ${sparky ? '' : className}`}
      style={under ? ({ '--note-under': under } as CSSProperties) : undefined}
      aria-label={rest['aria-label']}
    >
      {title ? <p className="font-display text-title mb-0.5">{title}</p> : null}
      <div className={hand ? 'font-hand text-question font-normal' : 'text-body font-bold'}>{children}</div>
      {actions ? <div className="mt-3 flex flex-wrap items-center gap-2">{actions}</div> : null}
    </Tag>
  );

  if (!sparky) return note;
  return (
    <div className={`flex items-end gap-3 ${className}`}>
      <Sparky mood={sparky} size={sparkySize} className="shrink-0" />
      {note}
    </div>
  );
}
