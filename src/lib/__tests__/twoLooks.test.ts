import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { DRESS_IMPORT, DRESS_SCREENS, LOOK_AWARE, isDressScreen, isLookAware } from './lookPaths';

/**
 * Guards that keep two looks affordable (design/DESIGN.md, "Two looks";
 * design/PLAYFUL-WORLD-BUILD-PLAN.md section 2).
 *
 * 1. No screen or feature file names a look. Only the look-aware paths in ./lookPaths.ts may
 *    say `world`/`notebook`, use `data-look`, `useLook()`, `getLook()` and friends, or import
 *    src/lib/look. (A route group's layout.tsx may wrap its pages in <NotebookOnly>: that is
 *    its documented use, for grown-up pages and calm screens.)
 * 2. Look CSS is written only as variables set on the [data-look] element:
 *    `[data-look="world"] { --x: …; }`. Never as a descendant rule (`[data-look="world"] .card`)
 *    or a Tailwind variant that looks up the tree (`[[data-look=world]_&]:…`): grown-up pages
 *    nest a `data-look="notebook"` wrapper inside an Adventure page, and the nearest attribute
 *    must win. Variables inherit, so they follow the nearest attribute; descendant rules do not.
 * 3. Whoever sets variables for one look sets the same variables for every look.
 */

const ROOT = process.cwd();
const LOOKS = ['notebook', 'world'];

function walk(dir: string, keep: (name: string) => boolean, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name !== '__tests__' && name !== 'node_modules') walk(full, keep, out);
    } else if (keep(name)) out.push(full);
  }
  return out;
}

const rel = (f: string) => path.relative(ROOT, f).split(path.sep).join('/');

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\w'"`\\])\/\/.*$/gm, '$1');
}

const CODE = walk(path.join(ROOT, 'src'), (n) => /\.(tsx?|mjs|cjs|js)$/.test(n) && !/\.test\.tsx?$/.test(n)).map((f) => ({
  file: rel(f),
  text: stripComments(readFileSync(f, 'utf8')),
}));
const CSS = walk(path.join(ROOT, 'src'), (n) => n.endsWith('.css')).map((f) => ({
  file: rel(f),
  text: readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''),
}));

// ── 1. Look names ─────────────────────────────────────────────────────────────

/** Ways code can name or read a look. Each match is one finding. */
const LOOK_NAME: Array<{ what: string; re: RegExp }> = [
  { what: "a look value ('world' / 'notebook')", re: /(['"`])(?:world|notebook)\1/g },
  { what: 'data-look', re: /\bdata-look\b|\bdata-\[look\b/g },
  {
    what: 'a look reader',
    re: /\b(?:useLook|getLook|hasChosenLook|lookHtmlAttributes|isLookChooserOn|LookProvider|resolveLook|parseLookCookie)\b/g,
  },
  { what: 'NotebookOnly', re: /\bNotebookOnly\b/g },
  { what: 'an import from src/lib/look', re: /(['"])(?:@\/|(?:\.\.?\/)+)(?:lib\/)?look(?:\/[^'"]*)?\1/g },
  { what: 'LOOK_CHOOSER', re: /\bLOOK_CHOOSER\b/g },
];

/**
 * Look names in one file. A route group's layout.tsx may import NotebookOnly and wrap its pages in it.
 * A dress screen (DRESS_SCREENS in ./lookPaths.ts) may have exactly one look import, DRESS_IMPORT.
 */
function lookNames(file: string, text: string): string[] {
  const t = /\/layout\.tsx$/.test(file)
    ? text
        .replace(/import\s*\{\s*NotebookOnly\s*\}\s*from\s*(['"])[^'"]*lib\/look\/LookProvider\1;?/g, '')
        .replace(/<\/?NotebookOnly>/g, '')
    : isDressScreen(file)
      ? text.replace(DRESS_IMPORT, '')
      : text;
  const found: string[] = [];
  for (const { what, re } of LOOK_NAME) for (const m of Array.from(t.matchAll(re))) found.push(`${what}: ${m[0]}`);
  return found;
}

/**
 * Files outside the look-aware paths that name a look today. A ratchet: it may only shrink.
 * Empty on 31 Dec 2026 (W0-e). Do not add to it: move the look-dependent part into a shared
 * part, a look part or one of the three look layouts instead.
 */
const KNOWN_OUTSIDE: Record<string, number> = {};

describe('two looks: no look in screens', () => {
  it('no screen or feature file names a look (only the look-aware paths may)', () => {
    const offenders: string[] = [];
    const counts: Record<string, number> = {};
    for (const { file, text } of CODE) {
      if (isLookAware(file)) continue;
      const names = lookNames(file, text);
      if (names.length === 0) continue;
      counts[file] = names.length;
      if ((KNOWN_OUTSIDE[file] ?? 0) < names.length) offenders.push(`${file}: ${names.join('; ')}`);
    }
    expect(
      offenders,
      'These files name a look but are not look-aware. A screen is written once and must come out right in every look ' +
        'from tokens and shared parts. Move what differs into a shared part (src/components/ui, src/components/shell), ' +
        'a look part (src/components/look, src/components/places) or one of the three look layouts ' +
        '(src/components/home/look, src/components/topics/look), using CSS variables or useLook() INSIDE that part. ' +
        `Look-aware paths: ${LOOK_AWARE.map((p) => p.re.source).join(' ')}\n  ` +
        offenders.join('\n  '),
    ).toEqual([]);
    // The ratchet only goes down: when a file is cleaned, remove it from KNOWN_OUTSIDE.
    for (const [file, max] of Object.entries(KNOWN_OUTSIDE)) {
      expect(counts[file] ?? 0, `${file} now names a look ${counts[file] ?? 0} times; lower KNOWN_OUTSIDE to match`).toBe(max);
    }
  });

  it('a dress screen reads the look only through the dress registry, once', () => {
    for (const { file } of DRESS_SCREENS) {
      const entry = CODE.find((c) => c.file === file);
      expect(entry, `${file} is listed in DRESS_SCREENS but does not exist`).toBeDefined();
      const text = entry ? entry.text : '';
      expect(text.split(DRESS_IMPORT).length - 1, `${file} must import the registry exactly as: ${DRESS_IMPORT}`).toBe(1);
      // Anything else that names a look is caught by the test above; the dress itself is never chosen here.
      expect(text, file).not.toMatch(/\b(?:NOTEBOOK_DRESS|QUEST_DRESS|DRESSES|dressFor|dressNameFor)\b/);
    }
    // Only a dress screen (or a look-aware file) may import the registry.
    for (const { file, text } of CODE) {
      if (isLookAware(file) || isDressScreen(file)) continue;
      expect(text, `${file} imports the dress registry but is not in DRESS_SCREENS`).not.toMatch(/lib\/look\/dress/);
    }
  });

  it('the finder sees look names and ignores ordinary words', () => {
    const probe = (src: string, file = 'src/app/(app)/home/page.tsx') => lookNames(file, stripComments(src)).length;
    expect(probe(`if (look === 'world') x();`)).toBe(1);
    expect(probe(`const { look } = useLook();`)).toBe(1);
    expect(probe(`import { getLook } from '@/lib/look/server';`)).toBe(2);
    expect(probe(`<div data-look="notebook">`)).toBe(2);
    expect(probe(`<p className="[[data-look=world]_&]:bg-card">`)).toBe(1);
    expect(probe(`<p>Maths in the real world!</p> // the notebook look\n/* 'world' */`)).toBe(0);
    expect(probe(`import { Card } from '@/components/look/Chooser';`)).toBe(0);
    expect(probe(`import { NotebookOnly } from '@/lib/look/LookProvider';\nreturn <NotebookOnly>{c}</NotebookOnly>;`, 'src/app/(app)/x/layout.tsx')).toBe(0);
    expect(probe(`import { NotebookOnly } from '@/lib/look/LookProvider';`, 'src/app/(app)/x/page.tsx')).toBeGreaterThan(0);
  });

  it('every look-aware path is real or planned (no typo lets a folder escape)', () => {
    // A folder in LOOK_AWARE that matches nothing is fine (look/ and places/ arrive in W1),
    // but each pattern must be anchored at src/ so it cannot match a screen by accident.
    for (const { re } of LOOK_AWARE) expect(re.source.startsWith('^src\\/'), re.source).toBe(true);
  });
});

// ── 2 and 3. Look CSS is variables on the [data-look] element, the same set in every look ──

interface LookBlock { file: string; look: string; vars: string[] }

/** `[data-look="world"]` (any quotes) as the whole selector: the look's name, else null. */
function lookOnlySelector(sel: string): string | null {
  const m = /^\[data-look=(["']?)([\w-]+)\1\]$/.exec(sel.trim());
  return m ? m[2] : null;
}

/** Problems in CSS text, and the variable blocks it sets per look. */
function checkCss(file: string, text: string): { problems: string[]; blocks: LookBlock[] } {
  const problems: string[] = [];
  const blocks: LookBlock[] = [];
  for (const m of Array.from(text.matchAll(/([^{};]+)\{([^{}]*)\}/g))) {
    const selector = m[1].trim();
    if (!/data-look\s*[~|^$*]?=/.test(selector)) continue; // [data-look] alone names no look
    const decls = m[2].split(';').map((d) => d.trim()).filter(Boolean);
    for (const sel of selector.split(',')) {
      const look = lookOnlySelector(sel);
      if (!look) {
        problems.push(`${file}: "${sel.trim()}" (a look value in a selector that styles something else; set a variable on the [data-look] element instead)`);
        continue;
      }
      if (!LOOKS.includes(look)) problems.push(`${file}: "${sel.trim()}" (no look is called "${look}")`);
      const plain = decls.filter((d) => !d.startsWith('--'));
      if (plain.length) problems.push(`${file}: "${sel.trim()}" sets ${plain.map((d) => d.split(':')[0].trim()).join(', ')} (only --variables may be set per look)`);
      blocks.push({ file, look, vars: decls.filter((d) => d.startsWith('--')).map((d) => d.split(':')[0].trim()) });
    }
  }
  return { problems, blocks };
}

/** In code: CSS written in strings (Sparky's style tag) and Tailwind variants that name a look. */
function checkCode(file: string, text: string): { problems: string[]; blocks: LookBlock[] } {
  const problems: string[] = [];
  const blocks: LookBlock[] = [];
  const RULE = /\[data-look=(["']?)[\w-]+\1\]\s*\{[^{}]*\}/g;
  for (const m of Array.from(text.matchAll(RULE))) {
    const r = checkCss(file, m[0]);
    problems.push(...r.problems);
    blocks.push(...r.blocks);
  }
  const rest = text.replace(RULE, '');
  for (const m of Array.from(rest.matchAll(/\[data-look\s*[~|^$*]?=[^\]]*\][^\s'"`{]*|data-\[look[^\]]*\][\w-]*:?/g))) {
    problems.push(`${file}: "${m[0]}" (a look value in a selector or class variant; use a variable set per look, or a look part)`);
  }
  return { problems, blocks };
}

const RESULTS = [...CSS.map(({ file, text }) => checkCss(file, text)), ...CODE.map(({ file, text }) => checkCode(file, text))];

describe('two looks: look CSS is variables only', () => {
  it('no look value is written as a descendant rule or a class variant, in CSS or in code', () => {
    const problems = RESULTS.flatMap((r) => r.problems);
    expect(
      problems,
      'Write look CSS only as variables on the [data-look] element: `[data-look="world"] { --x: …; }`, and read them ' +
        'with var(--x) in a class that every look shares. (tokens.css is written by scripts/build_tokens.py: add tokens ' +
        'to design/tokens.json.)\n  ' +
        problems.join('\n  '),
    ).toEqual([]);
  });

  it('a file that sets variables for one look sets the same variables for every look', () => {
    const byFile = new Map<string, Map<string, Set<string>>>();
    for (const b of RESULTS.flatMap((r) => r.blocks)) {
      const looks = byFile.get(b.file) ?? new Map<string, Set<string>>();
      const vars = looks.get(b.look) ?? new Set<string>();
      for (const v of b.vars) vars.add(v);
      looks.set(b.look, vars);
      byFile.set(b.file, looks);
    }
    expect(byFile.has('src/app/tokens.css'), 'tokens.css sets the look variables').toBe(true);
    const problems: string[] = [];
    for (const [file, looks] of Array.from(byFile)) {
      const all = new Set<string>();
      for (const vars of Array.from(looks.values())) for (const v of Array.from(vars)) all.add(v);
      for (const look of LOOKS) {
        const have = looks.get(look) ?? new Set<string>();
        const missing = Array.from(all).filter((v) => !have.has(v));
        if (missing.length) problems.push(`${file}: [data-look="${look}"] does not set ${missing.join(', ')}`);
      }
    }
    expect(
      problems,
      'Every look must set every look variable, or the other look keeps a stale value from further up the page.\n  ' + problems.join('\n  '),
    ).toEqual([]);
  });

  it('the checks catch descendant rules, class variants and stray properties', () => {
    const css = (t: string) => checkCss('x.css', t).problems.length;
    expect(css('[data-look="world"] { --a: 1; }')).toBe(0);
    expect(css(':root { --a: 1 } [data-look] .x { color: red }')).toBe(0); // [data-look] alone names no look
    expect(css('[data-look="world"] .card { color: red; }')).toBe(1);
    expect(css('[data-look="world"] > div, [data-look=world] { --a: 1 }')).toBe(1);
    expect(css('@media (min-width: 1px) { .x [data-look=\'world\'] { --a: 1 } }')).toBe(1);
    expect(css('[data-look="world"] { color: red; --a: 1 }')).toBe(1);
    expect(css('[data-look="adventure"] { --a: 1 }')).toBe(1);
    const code = (t: string) => checkCode('x.tsx', t).problems.length;
    expect(code(`'[data-look=world]{--s:none}' + '[data-look=notebook]{--s:inline}'`)).toBe(0);
    expect(code(`'[data-look=world] .x{display:none}'`)).toBe(1);
    expect(code(`className="[[data-look=world]_&]:hidden"`)).toBe(1);
    expect(code(`className="group-data-[look=world]:hidden"`)).toBe(1);
    expect(code(`<div data-look={look}>`)).toBe(0);
  });
});
