/**
 * The public question figures must match the bank.
 *
 * src/data/publicBankCounts.json is counted from data/bank. When the bank changes, this
 * test fails; regenerate the file with
 *   PUBLIC_COUNTS_WRITE=1 node "../../../node_modules/vitest/vitest.mjs" run src/lib/seo/__tests__/bankFacts.test.ts
 * and check the public pages still read true.
 */
import { readdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import {
  ALWAYS_SERVED_QUESTIONS,
  PUBLIC_BANK_COUNTS,
  PUBLIC_QUESTION_FLOOR,
  PUBLIC_QUESTION_FLOOR_TEXT,
  PUBLIC_GRADE5_TOPICS,
  type GradeCounts,
} from '../bankFacts';

const ROOT = process.cwd();
const COUNTS_FILE = path.join(ROOT, 'src/data/publicBankCounts.json');

interface BankRow {
  source?: unknown;
  correctAnswer?: unknown;
  options?: Array<{ text?: unknown }>;
}

/** A row practice can serve: four non-empty options and a keyed answer A–D. */
function servable(r: BankRow): boolean {
  const opts = Array.isArray(r.options) ? r.options : [];
  if (opts.length < 4) return false;
  if (!opts.slice(0, 4).every((o) => typeof o?.text === 'string' && o.text.trim() !== '')) return false;
  return typeof r.correctAnswer === 'string' && /^[ABCD]$/.test(r.correctAnswer);
}

function countGrade(grade: number): GradeCounts {
  const dir = path.join(ROOT, 'data/bank', `grade${grade}`);
  const out: GradeCounts = { real: 0, ai: 0, textbook: 0 };
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
    let text = readFileSync(path.join(dir, name), 'utf8');
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    const rows = JSON.parse(text) as BankRow[];
    for (const r of rows) {
      if (!servable(r)) continue;
      if (r.source === 'ai_generated') out.ai++;
      else if (r.source === 'ipm_textbook') out.textbook++;
      else out.real++;
    }
  }
  return out;
}

describe('public bank figures', () => {
  it('src/data/publicBankCounts.json matches data/bank', () => {
    const actual = { grade4: countGrade(4), grade5: countGrade(5) };
    if (process.env.PUBLIC_COUNTS_WRITE === '1') {
      writeFileSync(
        COUNTS_FILE,
        `{\n  "grade4": ${JSON.stringify(actual.grade4).replace(/,/g, ', ').replace(/^\{/, '{ ').replace(/\}$/, ' }')},\n` +
          `  "grade5": ${JSON.stringify(actual.grade5).replace(/,/g, ', ').replace(/^\{/, '{ ').replace(/\}$/, ' }')}\n}\n`,
      );
      return;
    }
    expect(PUBLIC_BANK_COUNTS).toEqual(actual);
  });

  it('the public figure is a floor of the always-served questions, rounded down to a hundred', () => {
    expect(ALWAYS_SERVED_QUESTIONS).toBe(PUBLIC_BANK_COUNTS.grade4.real + PUBLIC_BANK_COUNTS.grade5.real);
    expect(PUBLIC_QUESTION_FLOOR).toBeLessThanOrEqual(ALWAYS_SERVED_QUESTIONS);
    expect(ALWAYS_SERVED_QUESTIONS - PUBLIC_QUESTION_FLOOR).toBeLessThan(100);
    expect(PUBLIC_QUESTION_FLOOR % 100).toBe(0);
    expect(PUBLIC_QUESTION_FLOOR_TEXT).toBe(PUBLIC_QUESTION_FLOOR.toLocaleString('en-IN'));
  });

  it('the Grade 5 topic count shown on the front page is the topic tree', () => {
    expect(PUBLIC_GRADE5_TOPICS).toBe(getTopicsForGrade(5).length);
    expect(PUBLIC_GRADE5_TOPICS).toBeGreaterThan(0);
  });
});
