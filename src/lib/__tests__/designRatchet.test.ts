import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';

/**
 * Keeps the screens on the design system (design/DESIGN.md).
 *
 * Each rule counts a pattern the design system does not allow in screen code. The
 * counts may only go DOWN: when a screen is cleaned up, lower its number here; a
 * change that adds a new use fails this test. The aim is zero for every rule.
 * Use the type tokens (text-caption 13, text-label 15, text-body 17, text-title,
 * text-heading, text-display) and the shared parts in src/components/ui.
 */

const ROOTS = ['src/app', 'src/components'];
// Admin and developer screens are not part of the child's app.
const SKIP = [/[\\/]dev[\\/]/, /[\\/]seed[\\/]/];

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) files(full, out);
    else if (full.endsWith('.tsx')) out.push(full);
  }
  return out;
}

const SOURCES = ROOTS.flatMap((r) => files(path.join(process.cwd(), r)))
  .filter((f) => !SKIP.some((re) => re.test(f)))
  .map((f) => readFileSync(f, 'utf8'));

function count(re: RegExp): number {
  let n = 0;
  for (const src of SOURCES) n += (src.match(re) || []).length;
  return n;
}

const RULES: Array<{ name: string; re: RegExp; max: number; use: string }> = [
  { name: 'text-xs (12px, below the 13px floor)', re: /\btext-xs\b/g, max: MAX_XS(), use: 'text-caption' },
  { name: 'text-sm (14px, not in the scale)', re: /\btext-sm\b/g, max: MAX_SM(), use: 'text-label' },
  { name: 'text-[Npx] (made-up sizes)', re: /\btext-\[\d+(\.\d+)?px\]/g, max: MAX_PX(), use: 'a type token' },
  { name: 'uppercase labels', re: /\buppercase\b/g, max: MAX_UPPER(), use: 'sentence case' },
  { name: '<DuoButton> (old button)', re: /<DuoButton\b/g, max: MAX_DUO(), use: 'Button from @/components/ui/Button' },
];

// Baselines, measured when the rule was added (28 Dec 2026). Lower them as screens are cleaned.
function MAX_XS(): number { return 470; }
function MAX_SM(): number { return 542; }
function MAX_PX(): number { return 237; }
function MAX_UPPER(): number { return 19; }
function MAX_DUO(): number { return 54; }

describe('design ratchet', () => {
  for (const rule of RULES) {
    it(`no new ${rule.name}`, () => {
      const n = count(rule.re);
      expect(n, `${rule.name}: found ${n}, allowed ${rule.max}. Use ${rule.use} instead.`).toBeLessThanOrEqual(rule.max);
    });
  }

  it('baselines are kept tight (lower the number when you clean a screen)', () => {
    for (const rule of RULES) {
      const n = count(rule.re);
      expect(rule.max - n, `${rule.name}: now ${n}, baseline ${rule.max}. Lower the baseline to ${n}.`).toBeLessThanOrEqual(25);
    }
  });
});
