import { describe, it, expect } from 'vitest';
import { stockReactionLines } from '../tutor/stockLines';
import { tutorLine } from '../tutor/reactions';

describe('stockReactionLines', () => {
  it('has no placeholders and no repeats', () => {
    const lines = stockReactionLines();
    expect(lines.length).toBeGreaterThan(50);
    for (const line of lines) expect(line).not.toMatch(/\{/);
    expect(new Set(lines).size).toBe(lines.length);
  });

  it('includes the first-question line exactly as an unnamed child hears it', () => {
    const lines = stockReactionLines();
    for (let turn = 0; turn < 7; turn++) {
      const said = tutorLine({ kind: 'question', first: true }, { turn });
      expect(lines).toContain(said);
    }
  });
});
