import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RetryNudge } from '../ResultPanels';
import { WorkPaneDock } from '../SessionChrome';
import type { Question } from '@/types';

// The first-miss hint shows once at every width. On a miss the working pane opens
// the first hint (WorkPaneDock: shown from `tab`, 700px: under the question on a
// tablet held upright, beside it from 1180px), so RetryNudge shows its copy of the
// hint only where the working pane is hidden: on a phone. It was hidden only from
// 1180px before (commit eaf9a39), so from 700px to 1179px it showed twice.

// Vitest compiles JSX with the classic runtime (see components/ui/__tests__/icon.test.ts).
Object.assign(globalThis, { React });

const HINT = 'Think about which number is the whole.';

const question = {
  id: 'q1', topicId: 'grade5', subTopic: 'Fractions', difficulty: 'Medium',
  questionText: 'What is half of 10?', questionLatex: '',
  options: [], correctAnswer: 'A',
  hint1: HINT, hint2: '', hint3: '', stepByStep: [], misconceptions: {},
} as unknown as Question;

/** The class list of the nearest element wrapping `text`. */
function wrapperClasses(markup: string, text: string): string[] {
  const at = markup.indexOf(text);
  expect(at).toBeGreaterThan(-1);
  const before = markup.slice(0, at);
  const opens = Array.from(before.matchAll(/<div class="([^"]*)"/g));
  // The outermost div of the hint note: the last div opened by RetryNudge itself
  // around HintNote, found as the one whose classes carry a breakpoint display rule.
  for (let i = opens.length - 1; i >= 0; i--) {
    const cls = opens[i][1].split(/\s+/);
    if (cls.some((c) => /(^|:)hidden$/.test(c))) return cls;
  }
  return [];
}

describe('first-miss hint shows once', () => {
  it('RetryNudge hides its hint from exactly the width the working pane appears at', () => {
    const nudge = renderToStaticMarkup(createElement(RetryNudge, {
      question, line: 'Not quite, one more go!', firstPick: 'B', onShowMe: () => {},
    }));
    const dock = renderToStaticMarkup(createElement(WorkPaneDock, { stick: false, children: 'pane' }));

    const hintWrapper = wrapperClasses(nudge, HINT);
    const dockClasses = (dock.match(/class="([^"]*)"/) ?? ['', ''])[1].split(/\s+/);

    // The working pane: hidden on a phone, shown from `tab`.
    expect(dockClasses).toContain('hidden');
    expect(dockClasses).toContain('tab:block');
    // The nudge's hint: shown on a phone, hidden from `tab` (so also from 1180px).
    expect(hintWrapper).toContain('tab:hidden');
    expect(hintWrapper).not.toContain('min-[1180px]:hidden');
  });

  it('keeps the hint in the nudge for a phone', () => {
    const nudge = renderToStaticMarkup(createElement(RetryNudge, {
      question, line: 'Not quite, one more go!', firstPick: null, onShowMe: () => {},
    }));
    expect(nudge).toContain(HINT);
  });
});
