import { describe, expect, it } from 'vitest';
import { loadLookup, loadLookupSoon } from './lazyLookup';
import * as direct from './lookup';

describe('lazyLookup', () => {
  it('loads the same lookup module once, however often it is asked for', async () => {
    const [a, b, c] = await Promise.all([loadLookup(), loadLookup(), loadLookupSoon()]);
    expect(a).toBe(b);
    expect(a).toBe(c);
    expect(a.withVisual).toBe(direct.withVisual);
  });

  it('serves a question exactly as the direct import does', async () => {
    const { withVisual } = await loadLookupSoon();
    const someId = direct.visualQuestionIds()[0];
    const q = { id: someId, questionText: 'x', stepByStep: [] as unknown[] };
    expect(withVisual(q, { withSolution: true })).toEqual(direct.withVisual(q, { withSolution: true }));
    const none = { id: 'NO_SUCH_QUESTION', questionText: 'y' };
    expect(withVisual(none, { withSolution: false })).toEqual(direct.withVisual(none, { withSolution: false }));
  });
});
