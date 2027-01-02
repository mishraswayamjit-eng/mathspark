import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { kindNoteRule } from '@/lib/kindNote';
import { drillSessionsForGrade, type DrillData } from '@/lib/drillBand';
import { TOPIC_TREE } from '@/data/topicTree';
import { matchesSubTopicKey } from '@/lib/sharedUtils';
import fixesJson from '@/data/questionFixes/fixes.json';
import dailyPlan from '@/data/dailyChallenge/plan.json';
import { HELD_BACK_QUESTION_IDS, isHeldBackQuestion } from '@/lib/heldBack';

/**
 * Content integrity ratchets (design/INTEGRITY-AUDIT.md).
 *
 * Each number below is how many items were in that state on 1 Jan 2027, the day of the
 * audit. A count may go down (content was fixed: lower the ceiling in the same commit),
 * never up: new content that leaves a child stuck or misled fails here.
 *
 * The rules are the ones in scripts/audit/content_integrity.py (the full report); keep the two
 * in step. What a child sees is the bank row with src/data/questionFixes laid on top, and a
 * per-option note counts only when src/lib/kindNote.ts would let a child read it.
 */

const ROOT = process.cwd();
/** INTEGRITY_PRINT=1 prints today's counts, to lower a ceiling after a fix. */
const PRINT = process.env.INTEGRITY_PRINT === '1';

interface Option { id: string; text: string }
interface Step { text?: string; instruction?: string; latex?: string; step?: number }
interface Item {
  id?: string;
  sourceId?: string;
  node?: string | null;
  topicId?: string;
  subTopic?: string;
  difficulty?: string;
  source?: string;
  questionText: string;
  options: Option[];
  correctAnswer: string;
  hints?: string[];
  stepByStep?: Step[];
  misconceptions?: Record<string, string>;
}
interface Row extends Item { id: string; grade: number }
interface Fix { questionText?: string; options?: string[]; hints?: string[]; steps?: Step[] }

// ── Rules (same as scripts/audit/content_integrity.py) ────────────────────────────────────

/** A hint that fits any question (found by frequency analysis: the top ones appear 2,800+ times). */
const FILLER_HINT = new RegExp(
  '^(?:read the question (?:carefully|again)\\b.*|think step by step\\b.*|try working step by step\\.?'
  + '|try each (?:answer|option)\\b.*|check (?:your answer|if your answer|that your answer)\\b.*'
  + '|think about (?:which|what) (?:method|operation|formula)\\b.*|work (?:it )?out step by step\\.?'
  + '|look at the options\\b.*|use the given information\\b.*)$',
  'i',
);
/** A step that only names the option letter ("The answer is C.") or says "apply the method". */
const FILLER_STEP = new RegExp(
  '^(?:(?:so,? )?(?:the )?(?:correct )?(?:answer|option) (?:is )?:? ?\\(?[a-d]\\)?\\.?!?'
  + '|answer:? ?\\(?[a-d]\\)?\\.?|apply the relevant formula or method to compute the answer\\.?'
  + '|solve (?:it )?step by step\\.?)$',
  'i',
);
/** A wrong-option note with no reason in it. */
const FILLER_NOTE = new RegExp(
  '^(?:not quite(?: [-—–]+ try again)?!?\\.?|try again!?\\.?|incorrect\\.?|wrong\\.?|no\\.?|oops!?\\.?'
  + '|read the question again\\b.*|recheck your (?:work|answer|calculation)\\.?)$',
  'i',
);
const OTHER_LETTER = /\b(?:answer|option)\s*(?:is\s*)?:?\s*\(?([A-D])\)?(?=[\s.!,)]|$)/;
const PRAISE = /^(?:well done|correct[!.]|correct$|great job|excellent|that's right!|you got it|good job|yes[!,])/i;
const QUESTION_WORDS = new Set([
  'what', 'how', 'which', 'who', 'whom', 'whose', 'when', 'where', 'why', 'find', 'is', 'are', 'can',
  'do', 'does', 'did', 'will', 'would', 'should', 'could', 'if', 'calculate', 'compute', 'write',
  'express', 'evaluate', 'simplify', 'name', 'state', 'give', 'choose', 'select', 'identify', 'was',
  'were', 'has', 'have', 'solve', 'determine', 'convert', 'round', 'arrange', 'estimate', 'show',
]);
const ABBREV = /\b(?:sq|cm|mm|km|m|kg|g|rs|hr|hrs|min|sec|no|nos|approx|etc|i\.e|e\.g|mr|mrs|dr|st)\.$/i;

function norm(s: unknown): string {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}
function stepText(s: Step | string): string {
  if (typeof s === 'string') return norm(s);
  return norm([s.text, s.instruction, s.latex].filter(Boolean).join(' '));
}
function realSteps(steps: Array<Step | string> | undefined): string[] {
  return (steps ?? []).map(stepText).filter((t) => t && !FILLER_STEP.test(t));
}
function hasRealHint(hints: string[] | undefined): boolean {
  return (hints ?? []).some((h) => norm(h) !== '' && !FILLER_HINT.test(norm(h)));
}
function usefulNote(note: string | undefined): boolean {
  return kindNoteRule(note, { revealed: true }) === null && !FILLER_NOTE.test(norm(note));
}
/** "… Total handshakes?": the asking part is a bare noun phrase of at most three words. */
function telegraphic(q: string): boolean {
  let t = norm(q);
  if (!t.endsWith('?')) return false;
  t = t.replace(/\b((?:[A-Za-z]\.){2,})/g, (m) => m.replace(/\./g, ''));
  const parts: string[] = [];
  for (const p of t.split(/(?<=[.!?:])\s+/)) {
    if (!p.trim()) continue;
    if (parts.length && ABBREV.test(parts[parts.length - 1])) parts[parts.length - 1] += ' ' + p;
    else parts.push(p);
  }
  const last = parts.length ? parts[parts.length - 1] : t;
  if (last.includes('=') || !/^[A-Za-z]/.test(last)) return false;
  const words = last.match(/[A-Za-z]+/g) ?? [];
  if (words.length === 0 || words.length > 3 || !words.some((w) => w.length >= 3)) return false;
  return !QUESTION_WORDS.has((words[0] ?? '').toLowerCase());
}

type Flag = 'noSteps' | 'noRealHint' | 'noUsefulNote' | 'misleading' | 'badOptions' | 'telegraphic';

function flagsOf(q: Item): Set<Flag> {
  const out = new Set<Flag>();
  const opts = q.options ?? [];
  const key = norm(q.correctAnswer).toUpperCase();
  const texts = new Map(opts.map((o) => [o.id, norm(o.text)]));
  const squashed = opts.map((o) => norm(o.text).toLowerCase().replace(/\s+/g, '')).filter(Boolean);
  if (!texts.get(key) || opts.length < 4 || opts.some((o) => !norm(o.text)) || new Set(squashed).size !== squashed.length) {
    out.add('badOptions');
  }
  if (realSteps(q.stepByStep).length === 0) out.add('noSteps');
  if (!hasRealHint(q.hints)) out.add('noRealHint');
  const notes = q.misconceptions ?? {};
  const wrong = opts.map((o) => o.id).filter((id) => id !== key);
  if (!wrong.some((id) => usefulNote(notes[id]))) out.add('noUsefulNote');
  // Misleading: a wrong option praised, or a step or hint naming another letter as the answer.
  if (wrong.some((id) => PRAISE.test(norm(notes[id])))) out.add('misleading');
  const blobs = [...(q.stepByStep ?? []).map(stepText), ...(q.hints ?? []).map(norm)];
  for (const b of blobs) {
    const m = OTHER_LETTER.exec(b);
    if (m && 'ABCD'.includes(key) && key !== '' && m[1] !== key) { out.add('misleading'); break; }
  }
  if (telegraphic(q.questionText)) out.add('telegraphic');
  return out;
}

// ── Data ────────────────────────────────────────────────────────────────────────────────────

const FIXES = fixesJson as unknown as Record<string, Fix>;
const LETTERS = ['A', 'B', 'C', 'D'];

function withFix(r: Row): Row {
  const fx = FIXES[r.id];
  if (!fx) return r;
  const out: Row = { ...r };
  if (typeof fx.questionText === 'string') out.questionText = fx.questionText;
  if (Array.isArray(fx.options) && fx.options.length === 4) {
    out.options = fx.options.map((text, i) => ({ id: LETTERS[i], text }));
  }
  if (Array.isArray(fx.hints) && fx.hints.length === 3) out.hints = fx.hints;
  if (Array.isArray(fx.steps)) out.stepByStep = fx.steps;
  return out;
}

const BANK: Row[] = [];
for (const dir of readdirSync(path.join(ROOT, 'data', 'bank'))) {
  const m = /^grade(\d)$/.exec(dir);
  if (!m) continue;
  for (const file of readdirSync(path.join(ROOT, 'data', 'bank', dir))) {
    if (!file.endsWith('.json')) continue;
    const rows = JSON.parse(readFileSync(path.join(ROOT, 'data', 'bank', dir, file), 'utf8')) as Item[];
    for (const r of rows) BANK.push(withFix({ ...(r as Row), grade: Number(m[1]) }));
  }
}
const BY_ID = new Map(BANK.map((r) => [r.id, r]));
const FLAGS = new Map(BANK.map((r) => [r.id, flagsOf(r)]));

function countBank(grade: number, flag: Flag): number {
  let n = 0;
  for (const r of BANK) if (r.grade === grade && FLAGS.get(r.id)!.has(flag)) n++;
  return n;
}

// ── Ceilings (1 Jan 2027, re-measured on rel-4-1a). Lower them when content is fixed; never raise them.

/** Bank rows per grade, every source (AI_QUESTIONS_SERVE / AI_TEXTBOOK_SERVE rows included). */
const BANK_CEILINGS: Record<Flag, Record<number, number>> = {
  // Fewer than one real worked step (after "The answer is C."-only steps are discounted).
  noSteps: { 2: 772, 3: 667, 4: 0, 5: 0, 6: 478, 7: 471, 8: 459, 9: 461 },
  // No hint that is about this question.
  noRealHint: { 2: 764, 3: 667, 4: 0, 5: 0, 6: 478, 7: 471, 8: 459, 9: 461 },
  // No wrong option has a note a child may read that gives a reason.
  // (Grade 3 is 772 on rel-4-1a: kindNote.ts now also hides placeholder notes such as "Correct!".)
  // (Grade 5 361 -> 15 on rel-4-1, 2 Jan 2027: the past-paper notes and the G5B_/G5C_ rows, which all carry notes.)
  noUsefulNote: { 2: 800, 3: 772, 4: 1, 5: 15, 6: 969, 7: 749, 8: 478, 9: 490 },
  // Praises a wrong option, or a step/hint names a letter that is not the key.
  misleading: { 2: 0, 3: 25, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 },
  // Key not among the options, an empty option, or two options the same.
  badOptions: { 2: 4, 3: 1, 4: 0, 5: 0, 6: 1, 7: 0, 8: 0, 9: 0 },
  // "… Perimeter?": telegraphic question text.
  telegraphic: { 2: 69, 3: 104, 4: 34, 5: 1, 6: 101, 7: 0, 8: 0, 9: 0 },
};

describe('content integrity ratchets: question bank', () => {
  for (const flag of Object.keys(BANK_CEILINGS) as Flag[]) {
    it(`${flag} does not grow in any grade`, () => {
      const actual: Record<number, number> = {};
      for (let g = 2; g <= 9; g++) actual[g] = countBank(g, flag);
      if (PRINT) console.log('bank', flag, JSON.stringify(actual));
      for (let g = 2; g <= 9; g++) {
        expect(actual[g], `${flag} in Grade ${g}: was ${BANK_CEILINGS[flag][g]}`).toBeLessThanOrEqual(BANK_CEILINGS[flag][g]);
      }
    });
  }
});

describe('held-back list (src/data/heldBackQuestions.json, scripts/audit/held_back.py)', () => {
  it('holds exactly the bank rows that mislead (notes or steps contradict the key) or have bad options', () => {
    const expected = BANK.filter((r) => {
      const f = FLAGS.get(r.id)!;
      return f.has('misleading') || f.has('badOptions');
    }).map((r) => r.id).sort();
    expect([...HELD_BACK_QUESTION_IDS].sort()).toEqual(expected);
  });

  it('no servable bank row misleads or has bad options', () => {
    const servable = BANK.filter((r) => !isHeldBackQuestion(r.id));
    const bad = servable.filter((r) => FLAGS.get(r.id)!.has('misleading') || FLAGS.get(r.id)!.has('badOptions'));
    expect(bad.map((r) => r.id)).toEqual([]);
  });
});

describe('content integrity ratchets: skill drills as served (src/lib/drillBand.ts)', () => {
  const DRILLS = JSON.parse(readFileSync(path.join(ROOT, 'data', 'skill-drills.json'), 'utf8')) as DrillData;

  function servedDrillQuestions(grade: number): Map<string, Item> {
    const out = new Map<string, Item>();
    for (const topicId of Object.keys(DRILLS.topics)) {
      for (const levelId of Object.keys(DRILLS.topics[topicId].levels ?? {})) {
        for (const s of drillSessionsForGrade(DRILLS, topicId, levelId, grade)) {
          for (const q of s.questions) if (!out.has(q.sourceId)) out.set(q.sourceId, q as unknown as Item);
        }
      }
    }
    return out;
  }

  // Grades 4 and 5. data/skill-drills.json is being repaired (Release 4.1): lower these then.
  const DRILL_CEILINGS: Record<number, Partial<Record<Flag, number>>> = {
    4: { noSteps: 0, noRealHint: 0, noUsefulNote: 18, misleading: 0, badOptions: 0 },
    // noUsefulNote 49 -> 39 with the one-grade-below drill floor (1 Jan 2027).
    5: { noSteps: 0, noRealHint: 0, noUsefulNote: 39, misleading: 0, badOptions: 0 },
  };

  for (const grade of [4, 5]) {
    it(`Grade ${grade}: drill questions with no steps, hint or note do not grow`, () => {
      const counts: Partial<Record<Flag, number>> = {};
      for (const q of Array.from(servedDrillQuestions(grade).values())) {
        for (const f of Array.from(flagsOf(q))) counts[f] = (counts[f] ?? 0) + 1;
      }
      if (PRINT) console.log('drills', grade, JSON.stringify(counts));
      for (const [flag, ceiling] of Object.entries(DRILL_CEILINGS[grade]) as Array<[Flag, number]>) {
        expect(counts[flag] ?? 0, `drills, Grade ${grade}, ${flag}: was ${ceiling}`).toBeLessThanOrEqual(ceiling);
      }
    });

    it(`Grade ${grade}: no drill question comes from more than one grade above or below`, () => {
      for (const q of Array.from(servedDrillQuestions(grade).values())) {
        expect((q as unknown as { originalGrade: number }).originalGrade).toBeLessThanOrEqual(grade + 1);
        expect((q as unknown as { originalGrade: number }).originalGrade).toBeGreaterThanOrEqual(grade - 1);
      }
    });
  }
});

describe('content integrity ratchets: daily challenge plan', () => {
  const plan = dailyPlan as unknown as { grades: Record<string, string[][]> };
  const CEILINGS: Record<string, { noSteps: number; missing: number; otherGrade: number }> = {
    3: { noSteps: 0, missing: 0, otherGrade: 0 },
    4: { noSteps: 0, missing: 0, otherGrade: 0 },
    5: { noSteps: 0, missing: 0, otherGrade: 0 },
  };
  for (const g of Object.keys(CEILINGS)) {
    it(`Grade ${g}: planned questions exist, are of the grade, and the ones with no steps do not grow`, () => {
      const ids = new Set(plan.grades[g].flat());
      let noSteps = 0;
      let missing = 0;
      let otherGrade = 0;
      for (const id of Array.from(ids)) {
        const r = BY_ID.get(id);
        if (!r) { missing++; continue; }
        if (r.grade !== Number(g)) otherGrade++;
        if (FLAGS.get(id)!.has('noSteps')) noSteps++;
      }
      if (PRINT) console.log('daily', g, JSON.stringify({ noSteps, missing, otherGrade }));
      expect(missing).toBeLessThanOrEqual(CEILINGS[g].missing);
      expect(otherGrade).toBeLessThanOrEqual(CEILINGS[g].otherGrade);
      expect(noSteps, `daily Grade ${g} no steps: was ${CEILINGS[g].noSteps}`).toBeLessThanOrEqual(CEILINGS[g].noSteps);
    });
  }
});

describe('content integrity ratchets: dead ends', () => {
  const GATED = new Set(['ai_generated', 'ipm_textbook']);

  function nodeRows(nodeId: string): Row[] {
    const node = TOPIC_TREE.find((t) => t.id === nodeId)!;
    return BANK.filter((r) => {
      if (r.grade !== node.grade) return false;
      if (r.node) return r.node === node.id;
      return r.topicId === node.dbTopicId && matchesSubTopicKey(r.subTopic, node.subTopicKey ?? '');
    });
  }

  it('topic-tree nodes with no question at all (practice opens on "no more questions") do not grow', () => {
    const empty = TOPIC_TREE.filter((t) => /^gr\d_/.test(t.id) && nodeRows(t.id).length === 0).map((t) => t.id);
    if (PRINT) console.log('empty nodes', empty.join(', '));
    // gr3_geometry, gr6_percentages, gr8_quads, gr9_surface, gr9_coordinate on 1 Jan 2027.
    expect(empty.length, empty.join(', ')).toBeLessThanOrEqual(5);
    expect(empty.filter((id) => id.startsWith('gr4_') || id.startsWith('gr5_'))).toEqual([]);
  });

  it('Grade 4 and 5 levels (Easy / Medium / Hard) with no question served by default do not grow', () => {
    const emptyLevels: string[] = [];
    for (const t of TOPIC_TREE) {
      if (t.grade !== 4 && t.grade !== 5) continue;
      const rows = nodeRows(t.id).filter((r) => !GATED.has(r.source ?? ''));
      for (const level of ['Easy', 'Medium', 'Hard']) {
        if (!rows.some((r) => r.difficulty === level)) emptyLevels.push(`${t.id}:${level}`);
      }
    }
    if (PRINT) console.log('empty levels', emptyLevels.join(', '));
    // None on 2 Jan 2027 (rel-4-1: the G5C Easy questions filled gr5_operations1 and gr5_triangles);
    // gr5_operations1:Easy and gr5_triangles:Easy on 1 Jan 2027 (with AI_QUESTIONS_SERVE off).
    expect(emptyLevels.length, emptyLevels.join(', ')).toBeLessThanOrEqual(0);
  });

  it('lesson quiz items with no worked solution do not grow (the quiz format has no solution field)', () => {
    let noSolution = 0;
    for (const file of readdirSync(path.join(ROOT, 'data', 'lessons'))) {
      const lesson = JSON.parse(readFileSync(path.join(ROOT, 'data', 'lessons', file), 'utf8')) as {
        levels: Array<{ quiz?: Array<Record<string, unknown>> }>;
      };
      for (const lv of lesson.levels) {
        for (const q of lv.quiz ?? []) {
          if (!['solution', 'explanation', 'why', 'steps'].some((k) => norm(q[k]) !== '')) noSolution++;
        }
      }
    }
    if (PRINT) console.log('lesson quiz no solution', noSolution);
    expect(noSolution).toBeLessThanOrEqual(840);
  });

  it('maths stories whose challenge has no answer do not grow', () => {
    const stories = (JSON.parse(readFileSync(path.join(ROOT, 'data', 'math-stories.json'), 'utf8')) as {
      stories: Array<Record<string, unknown>>;
    }).stories;
    const noAnswer = stories.filter((s) => s.sparkyQuestion && !('answer' in s || 'sparkyAnswer' in s || 'solution' in s));
    expect(noAnswer.length).toBeLessThanOrEqual(30);
  });
});
