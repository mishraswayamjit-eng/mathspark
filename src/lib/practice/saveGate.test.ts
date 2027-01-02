import { readFileSync } from 'fs';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSaveGate, nextWaitsForSave, SAVE_WAIT_CAP_MS } from './saveGate';
import { computeLadder, ladderTiers } from './ladder';
import type { LadderAttempt, LadderQuestionMeta } from './ladder';

/** A promise the test settles by hand. */
function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

describe('the save gate (the next question waits for the answers before it)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('goes straight on when nothing is being saved', async () => {
    const gate = createSaveGate();
    let done = false;
    gate.settled().then(() => { done = true; });
    await Promise.resolve();
    await Promise.resolve();
    expect(done).toBe(true);
  });

  it('asks for the next question only after the answer is saved, however slow the save (up to the cap)', async () => {
    const gate = createSaveGate();
    const save = deferred();
    gate.track(save.promise);
    let asked = false;
    gate.settled().then(() => { asked = true; });

    // The old code asked anyway after 800 ms; a save can take longer than that.
    await vi.advanceTimersByTimeAsync(800);
    expect(asked).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(asked).toBe(false);

    save.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toBe(true);
  });

  it('waits for every earlier answer, not only the latest one', async () => {
    const gate = createSaveGate();
    const first = deferred();
    const second = deferred();
    gate.track(first.promise);
    gate.track(second.promise);
    let asked = false;
    gate.settled().then(() => { asked = true; });

    second.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toBe(false);

    first.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toBe(true);
  });

  it('counts a save that rejects as settled', async () => {
    const gate = createSaveGate();
    const save = deferred();
    gate.track(save.promise);
    let asked = false;
    gate.settled().then(() => { asked = true; });
    save.reject(new Error('offline'));
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toBe(true);
  });

  it('goes on after the cap when a save never ends, so the child is never stuck', async () => {
    const gate = createSaveGate();
    gate.track(new Promise<void>(() => { /* never settles */ }));
    let asked = false;
    gate.settled().then(() => { asked = true; });
    await vi.advanceTimersByTimeAsync(SAVE_WAIT_CAP_MS - 1);
    expect(asked).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(asked).toBe(true);
  });

  it('does not wait for an answer given after the next question was asked for', async () => {
    const gate = createSaveGate();
    let asked = false;
    const waiting = gate.settled().then(() => { asked = true; });
    gate.track(new Promise<void>(() => { /* never settles */ }));
    await waiting;
    expect(asked).toBe(true);
  });

  it('a later wait after everything is saved goes straight on again', async () => {
    const gate = createSaveGate();
    const save = deferred();
    gate.track(save.promise);
    save.resolve();
    await vi.advanceTimersByTimeAsync(0);
    let asked = false;
    gate.settled().then(() => { asked = true; });
    await Promise.resolve();
    await Promise.resolve();
    expect(asked).toBe(true);
  });
});

describe('which practice waits for the save', () => {
  it('Mixed waits (the ladder and the streak rules read the saved answers)', () => {
    expect(nextWaitsForSave(null)).toBe(true);
  });
  it('a picked level does not (no ladder, mastery mix or streak rules)', () => {
    expect(nextWaitsForSave('easy')).toBe(false);
    expect(nextWaitsForSave('medium')).toBe(false);
    expect(nextWaitsForSave('hard')).toBe(false);
  });
});

// ── A play-through of the Mixed ladder with slow saves ───────────────────────
// The server's pick is modelled by the real ladder rules (`computeLadder`,
// `ladderTiers`) over the answers it has recorded; an answer is recorded only
// when its save lands. The client does what the practice page does: save the
// answer, then ask for the next question through the gate.

const GEN = 'variant_generator_phase1';
interface SimQuestion extends LadderQuestionMeta { id: string }

function topicPool(): SimQuestion[] {
  const out: SimQuestion[] = [];
  for (let i = 1; i <= 10; i++) {
    out.push({ id: 'e' + i, difficulty: 'Easy', source: GEN });
    out.push({ id: 'm' + i, difficulty: 'Medium', source: GEN });
    out.push({ id: 'h' + i, difficulty: 'Hard', source: GEN });
  }
  return out;
}

/** Difficulties of the first `count` questions served to a child who gets every one right. */
async function playThrough(capMs: number, saveMs: number, count: number): Promise<string[]> {
  const pool = topicPool();
  const recorded: LadderAttempt[] = [];
  const seen = new Set<string>();
  const gate = createSaveGate(capMs);

  const serverPick = (): SimQuestion => {
    const plan = computeLadder({ topicLabel: 'Equations', pool, attempts: recorded });
    if (!plan) throw new Error('no ladder');
    const q = ladderTiers(plan, pool.filter((p) => !seen.has(p.id)))[0][0];
    seen.add(q.id);
    return q;
  };

  const served: string[] = [];
  let q = serverPick(); // the first question, at the start
  for (let k = 1; k <= count; k++) {
    served.push(q.difficulty);
    const answered = q;
    // The child answers right; the server records it only when the save lands.
    const save = new Promise<void>((resolve) => {
      setTimeout(() => {
        recorded.push({ questionId: answered.id, difficulty: answered.difficulty, source: answered.source, isCorrect: true });
        resolve();
      }, saveMs);
    });
    gate.track(save);
    let next: SimQuestion | null = null;
    gate.settled().then(() => { next = serverPick(); });
    // The child reads the result and presses Next once the question is there.
    await vi.advanceTimersByTimeAsync(Math.max(capMs, saveMs) + 10);
    if (!next) throw new Error('the next question did not arrive');
    q = next;
  }
  return served;
}

describe('Mixed ladder: Warm-up is finished after exactly two right first answers', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('the ladder rule itself: one right answer is still Warm-up, two are Build', () => {
    const pool = topicPool();
    const right = (id: string): LadderAttempt => ({ questionId: id, difficulty: 'Easy', source: GEN, isCorrect: true });
    const one = computeLadder({ topicLabel: 'Equations', pool, attempts: [right('e1')] });
    const two = computeLadder({ topicLabel: 'Equations', pool, attempts: [right('e1'), right('e2')] });
    expect(one?.info.current).toBe(0);
    expect(one?.info.got).toBe(1);
    expect(two?.info.current).toBe(1);
    expect(two?.info.got).toBe(0);
  });

  it('with saves slower than the old 800 ms wait, question 3 is the first Medium', async () => {
    const served = await playThrough(SAVE_WAIT_CAP_MS, 1500, 4);
    expect(served).toEqual(['Easy', 'Easy', 'Medium', 'Medium']);
  });

  it('with fast saves, question 3 is the first Medium too', async () => {
    const served = await playThrough(SAVE_WAIT_CAP_MS, 150, 4);
    expect(served).toEqual(['Easy', 'Easy', 'Medium', 'Medium']);
  });

  it('(the bug, for the record) a wait capped at 800 ms with 1.5 s saves served the first Medium at question 4', async () => {
    const served = await playThrough(800, 1500, 4);
    expect(served).toEqual(['Easy', 'Easy', 'Easy', 'Medium']);
  });
});

// ── The practice page uses the gate ──────────────────────────────────────────
// The page is not rendered in unit tests; these lines check that it keeps the
// order: every save is tracked and the next-question fetch waits on the gate.

describe('the practice page keeps the save-then-next order', () => {
  const page = readFileSync(
    join(process.cwd(), 'src', 'app', '(app)', 'practice', '[topicId]', 'page.tsx'),
    'utf8',
  );

  it('tracks every answer save in the gate', () => {
    expect(page).toMatch(/saveGate\.track\(saved\)/);
  });

  it('waits on the gate before asking for the next question (unless a level is picked)', () => {
    expect(page).toMatch(/if \(waitsForSave\) await saveGate\.settled\(\);/);
  });

  it('has no fixed short wait after which the next question is fetched anyway', () => {
    expect(page).not.toMatch(/PREFETCH_WAIT_MS/);
  });

  it('fetches the second question ahead of the first answer only with a picked level (start and restart)', () => {
    expect(page.match(/if \(!waitsForSave\) prefetchNext\(\);/g) ?? []).toHaveLength(2);
  });
});
