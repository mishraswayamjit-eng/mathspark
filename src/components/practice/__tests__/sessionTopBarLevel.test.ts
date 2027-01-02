import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SessionTopBar } from '@/components/practice/SessionChrome';

// The practice top bar's level select (data-testid="practice-level-pick"): a level with
// no question in the session's pool stays in the list, disabled, with a kind word.

// The components use the classic JSX transform in tests.
Object.assign(globalThis, { React });

function bar(level: 'easy' | 'medium' | 'hard' | null, levelCounts?: { easy: number; medium: number; hard: number } | null) {
  return renderToStaticMarkup(
    createElement(SessionTopBar, {
      onBack: () => undefined,
      topic: 'gr5_triangles',
      title: 'Triangles',
      level,
      onPickLevel: () => undefined,
      levelCounts,
      progress: null,
    }),
  );
}

describe('the practice top bar level select', () => {
  it('offers an empty level disabled, with "(none yet)"', () => {
    const html = bar(null, { easy: 0, medium: 9, hard: 4 });
    expect(html).toContain('data-testid="practice-level-pick"');
    expect(html).toMatch(/<option value="easy" disabled="">Easy \(none yet\)<\/option>/);
    expect(html).toMatch(/<option value="medium">Medium<\/option>/);
  });

  it('offers every level when the counts are unknown', () => {
    const html = bar(null, null);
    expect(html).not.toContain('disabled=""');
    expect(html).not.toContain('none yet');
  });

  it('keeps the level the session is on selectable, even if it counts as empty', () => {
    const html = bar('easy', { easy: 0, medium: 9, hard: 4 });
    expect(html).toMatch(/<option value="easy" selected="">Easy<\/option>/);
  });
});
