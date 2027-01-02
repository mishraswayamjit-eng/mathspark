import { describe, expect, it } from 'vitest';
import { stuckCoachFallback } from '@/lib/llm/stuckCoachFallback';

describe("Sparky's hint fallback", () => {
  it('names the first step only for a question with a real worked solution', () => {
    expect(stuckCoachFallback(true)).toMatch(/first step/);
    expect(stuckCoachFallback(false)).not.toMatch(/step/i);
    expect(stuckCoachFallback(false)).toMatch(/hints/);
  });

  it('never says wrong, incorrect, failed or error', () => {
    for (const line of [stuckCoachFallback(true), stuckCoachFallback(false)]) {
      expect(line).not.toMatch(/\b(wrong|incorrect|fail\w*|error)\b/i);
    }
  });
});
