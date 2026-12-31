import type { ReactNode } from 'react';

// A highlighter stroke behind a word or a number, as if marked in the book
// (home.html "3 right answers", lesson.html the line that changed). Yellow for
// "look here", mint for "this is what changed" between steps.
//
//   <Highlight>Aanya</Highlight>
//   <Highlight tone="mint">x = 11</Highlight>
//   <Highlight wrap>a phrase that may run onto a second line</Highlight>
//   <Highlight wipe>3 right answers</Highlight>     wipes in left to right (300ms) once
//
// Short words use the blob (`.hl`, does not wrap); `wrap` uses the flat band
// (`.hlw`) that breaks across lines. The wipe only plays when the child has not
// asked for less motion. Highlighter goes behind ink text only. In Adventure the
// stroke is gold and lies straight (--tilt 0).

export interface HighlightProps {
  children: ReactNode;
  tone?: 'yellow' | 'mint';
  /** For a phrase that may wrap onto a second line. */
  wrap?: boolean;
  /** Wipe in from left to right once when shown. */
  wipe?: boolean;
  className?: string;
}

export default function Highlight({ children, tone = 'yellow', wrap = false, wipe = false, className = '' }: HighlightProps) {
  const cls = [wrap ? 'hlw' : 'hl', tone === 'mint' ? 'mint' : '', wipe ? 'hl-wipe' : '', className].filter(Boolean).join(' ');
  return <span className={cls}>{children}</span>;
}
