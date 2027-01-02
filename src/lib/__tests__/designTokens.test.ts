import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import ts from 'typescript';
import tailwindConfig from '../../../tailwind.config';

/**
 * The two looks (design/DESIGN.md, "Looks"): Notebook (`notebook`) and Adventure (`world`).
 *
 * 1. Every look-scoped token has a value for every look, and nothing else.
 * 2. src/app/tokens.css says what design/tokens.json says: :root holds the Notebook values
 *    (the default), and each [data-look] block holds every look-scoped token for that look.
 *    If this fails after editing tokens.json, run `python scripts/build_tokens.py`.
 * 3. Every text/background pair the app uses meets WCAG contrast in BOTH looks, worked out
 *    here from the token values: 4.5:1 for text, 3:1 for large text and for UI marks
 *    (outlines, focus rings, emblems that carry meaning). Pairs come from two places: the
 *    hand-kept PAIRS list below, and pairs read from the code (the shared parts' class lists
 *    and the globals.css utilities, see derivedPairs()).
 */

const ROOT = process.cwd();
type Tok = { $value: unknown; $type?: string; $description?: string };
type Group = Record<string, unknown>;
const tokens = JSON.parse(readFileSync(path.join(ROOT, 'design/tokens.json'), 'utf8')) as Record<string, Group>;
const css = readFileSync(path.join(ROOT, 'src/app/tokens.css'), 'utf8');

const EXT = tokens.$extensions['app.socratic.design'] as {
  looks: string[];
  defaultLook: string;
  lookScoped: string[];
  shared: string[];
};
const LOOKS = EXT.looks;

const entries = (g: Group): Array<[string, Tok]> =>
  Object.entries(g).filter(([k]) => !k.startsWith('$')) as Array<[string, Tok]>;
const isPerLook = (t: Tok): t is { $value: Record<string, string> } =>
  typeof t.$value === 'object' && t.$value !== null && !('fontSize' in (t.$value as object));

/** Every token as [path, token], topic families flattened. */
function allTokens(group: string): Array<[string, Tok]> {
  const g = tokens[group];
  if (group !== 'topic') return entries(g).map(([k, t]) => [`${group}.${k}`, t]);
  return entries(g).flatMap(([family, steps]) =>
    entries(steps as unknown as Group).map(([step, t]) => [`topic.${family}.${step}`, t] as [string, Tok]),
  );
}

/** The CSS variable a token path is written to (scripts/build_tokens.py). */
function cssVar(p: string): string {
  const [group, a, b] = p.split('.');
  switch (group) {
    case 'color':
    case 'accent':
      return `--color-${a}`;
    case 'topic':
      return `--color-topic-${a}${b === 'mid' ? '' : `-${b}`}`;
    case 'effect':
      return `--${a}`;
    default:
      return `--${group}-${a}`;
  }
}

function value(p: string, look: string): string {
  const [group, a, b] = p.split('.');
  const t = (group === 'topic' ? (tokens.topic[a] as Group)[b] : tokens[group][a]) as Tok | undefined;
  if (!t) throw new Error(`no token ${p}`);
  return isPerLook(t) ? t.$value[look] : (t.$value as string);
}

/** Declarations of one CSS block, by selector. */
function block(selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, `tokens.css has a ${selector} block`).toBeGreaterThanOrEqual(0);
  const body = css.slice(start, css.indexOf('}', start));
  const out = new Map<string, string>();
  for (const m of Array.from(body.matchAll(/^\s*(--[\w-]+):\s*(.+?);\s*$/gm))) out.set(m[1], m[2]);
  return out;
}

const LOOK_SCOPED_PATHS = [...EXT.lookScoped.flatMap(allTokens), ...allTokens('font').filter(([, t]) => isPerLook(t))];

describe('design tokens: two looks', () => {
  it('knows the two looks, Notebook first and the default', () => {
    expect(LOOKS).toEqual(['notebook', 'world']);
    expect(EXT.defaultLook).toBe('notebook');
  });

  it('every token in a look-scoped group has a value for every look, and only those', () => {
    for (const group of EXT.lookScoped) {
      const toks = allTokens(group);
      expect(toks.length, group).toBeGreaterThan(0);
      for (const [p, t] of toks) {
        expect(isPerLook(t), `${p} must have "$value": {${LOOKS.join(', ')}}`).toBe(true);
        expect(Object.keys(t.$value as object).sort(), p).toEqual([...LOOKS].sort());
        for (const look of LOOKS) expect(String((t.$value as Record<string, string>)[look]).trim(), `${p} (${look})`).not.toBe('');
      }
    }
  });

  it('shared groups have one value, the same in every look', () => {
    for (const group of EXT.shared) for (const [p, t] of allTokens(group)) expect(isPerLook(t), p).toBe(false);
  });

  it('every colour is a #rrggbb value in every look (the -rgb twins need it)', () => {
    for (const group of ['color', 'topic', 'accent', 'surface']) {
      for (const [p] of allTokens(group)) for (const look of LOOKS) expect(value(p, look), `${p} (${look})`).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('tokens.css :root holds every token with the Notebook value', () => {
    const root = block(':root');
    for (const [p] of LOOK_SCOPED_PATHS) {
      expect(root.get(cssVar(p)), `${cssVar(p)} on :root`).toBe(value(p, 'notebook'));
    }
    for (const [p, t] of allTokens('typography')) {
      const v = t.$value as { fontSize: string };
      expect(root.get(`--text-${p.split('.')[1]}`), p).toBe(v.fontSize);
    }
    for (const [p] of allTokens('spacing')) expect(root.get(cssVar(p)), p).toBe(value(p, 'notebook'));
  });

  it('tokens.css has a block per look with every look-scoped token, and no stray variables', () => {
    for (const look of LOOKS) {
      const decl = block(`[data-look="${look}"]`);
      const want = new Set<string>();
      for (const [p] of LOOK_SCOPED_PATHS) {
        const v = cssVar(p);
        want.add(v);
        expect(decl.get(v), `${v} under [data-look="${look}"]`).toBe(value(p, look));
        if (v.startsWith('--color-')) {
          want.add(`${v}-rgb`);
          const h = value(p, look).slice(1);
          const rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(' ');
          expect(decl.get(`${v}-rgb`), `${v}-rgb under [data-look="${look}"]`).toBe(rgb);
        }
      }
      for (const name of Array.from(decl.keys())) expect(want.has(name), `${name} under [data-look="${look}"] is not in tokens.json`).toBe(true);
    }
  });
});

// ── tokens.css is current, and every variable the code reads exists ───────────

/** What scripts/build_tokens.py writes for one block, as `--name: value` lines (order aside). */
function expectedBlock(look: string, withShared: boolean): string[] {
  const out: string[] = [];
  const colour = (name: string, v: string) => {
    const h = v.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    out.push(`--color-${name}: ${v};`, `--color-${name}-rgb: ${[0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)).join(' ')};`);
  };
  for (const [p] of allTokens('color')) colour(p.split('.')[1], value(p, look));
  for (const [p] of allTokens('topic')) {
    const [, fam, step] = p.split('.');
    colour(`topic-${fam}${step === 'mid' ? '' : `-${step}`}`, value(p, look));
  }
  for (const [p] of allTokens('accent')) colour(p.split('.')[1], value(p, look));
  for (const g of ['radius', 'border', 'shadow', 'surface']) for (const [p] of allTokens(g)) out.push(`--${g}-${p.split('.')[1]}: ${value(p, look)};`);
  for (const [p] of allTokens('effect')) out.push(`--${p.split('.')[1]}: ${value(p, look)};`);
  for (const [p, t] of allTokens('font')) if (isPerLook(t)) out.push(`--font-${p.split('.')[1]}: ${value(p, look)};`);
  if (withShared) {
    for (const [p, t] of allTokens('typography')) {
      const v = t.$value as { fontSize: string; lineHeight: number; fontWeight: number };
      const n = p.split('.')[1];
      out.push(`--text-${n}: ${v.fontSize};`, `--leading-${n}: ${v.lineHeight};`, `--weight-${n}: ${v.fontWeight};`);
    }
    for (const [p, t] of allTokens('spacing')) out.push(`--spacing-${p.split('.')[1]}: ${t.$value as string};`);
  }
  return out.sort();
}

/** The `--name: value` lines of one tokens.css block, as written. */
function writtenBlock(selector: string): string[] {
  const start = css.indexOf(`${selector} {`);
  expect(start, `tokens.css has a ${selector} block`).toBeGreaterThanOrEqual(0);
  const body = css.slice(start + selector.length + 2, css.indexOf('}', start));
  return body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith('--'))
    .sort();
}

describe('design tokens: tokens.css is current and complete', () => {
  it('every group is either look-scoped or shared, and the generator writes every look-scoped group', () => {
    const groups = Object.keys(tokens).filter((k) => !k.startsWith('$'));
    for (const g of groups) {
      expect(
        [...EXT.lookScoped, ...EXT.shared, 'font'].includes(g),
        `design/tokens.json group "${g}" is in neither lookScoped nor shared ($extensions): add it to one, and teach scripts/build_tokens.py to write it`,
      ).toBe(true);
    }
    expect([...EXT.lookScoped].sort()).toEqual(['accent', 'border', 'color', 'effect', 'radius', 'shadow', 'surface', 'topic']);
  });

  it('src/app/tokens.css holds exactly what scripts/build_tokens.py writes (no hand edits, nothing stale)', () => {
    const fix = 'Run `python scripts/build_tokens.py` and commit tokens.css. (If you changed the script, change expectedBlock() here too.)';
    expect(css.startsWith('/* GENERATED from design/tokens.json by scripts/build_tokens.py'), fix).toBe(true);
    expect(writtenBlock(':root'), `:root. ${fix}`).toEqual(expectedBlock('notebook', true));
    for (const look of LOOKS) expect(writtenBlock(`[data-look="${look}"]`), `[data-look="${look}"]. ${fix}`).toEqual(expectedBlock(look, false));
    const selectors = Array.from(css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/^([^\s{}][^{}]*)\{/gm)).map((m) => m[1].trim());
    expect(selectors, `tokens.css has only :root and one block per look. ${fix}`).toEqual([':root', ...LOOKS.map((l) => `[data-look="${l}"]`)]);
  });

  it('every token variable the code reads is defined in tokens.css', () => {
    // --font-nunito, --font-fredoka and --font-hand come from next/font in the root layout.
    const FROM_NEXT_FONT = new Set(['--font-nunito', '--font-fredoka', '--font-hand']);
    const defined = new Set(writtenBlock(':root').map((l) => l.slice(0, l.indexOf(':'))));
    const missing = new Map<string, string>();
    const scan = (file: string) => {
      const text = readFileSync(file, 'utf8');
      for (const m of Array.from(text.matchAll(/var\((--(?:color|radius|shadow|surface|border|font|text|leading|weight|spacing)-[\w-]+)/g))) {
        if (!defined.has(m[1]) && !FROM_NEXT_FONT.has(m[1])) missing.set(m[1], path.relative(ROOT, file).split(path.sep).join('/'));
      }
    };
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) { if (name !== '__tests__') walk(full); }
        else if (/\.(tsx?|css)$/.test(name) && name !== 'tokens.css') scan(full);
      }
    };
    walk(path.join(ROOT, 'src'));
    scan(path.join(ROOT, 'tailwind.config.ts'));
    expect(
      Array.from(missing).map(([v, f]) => `${v} (read in ${f})`),
      'These variables are read but no token defines them, so they are empty in every look. Add the token to design/tokens.json (a value per look) and run python scripts/build_tokens.py, or fix the name.',
    ).toEqual([]);
  });
});

// ── Contrast (WCAG 2.x), in both looks ────────────────────────────────────────

function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** CIE76 colour difference (sRGB, D65). */
function deltaE(a: string, b: string): number {
  const lab = (hex: string): number[] => {
    const [r, g, bl] = [0, 2, 4].map((i) => {
      const c = parseInt(hex.slice(1 + i, 3 + i), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const xyz = [
      (0.4124 * r + 0.3576 * g + 0.1805 * bl) / 0.95047,
      0.2126 * r + 0.7152 * g + 0.0722 * bl,
      (0.0193 * r + 0.1192 * g + 0.9505 * bl) / 1.08883,
    ].map((t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116));
    return [116 * xyz[1] - 16, 500 * (xyz[0] - xyz[1]), 200 * (xyz[1] - xyz[2])];
  };
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

type Kind = 'text' | 'large' | 'ui';
const NEEDS: Record<Kind, number> = { text: 4.5, large: 3, ui: 3 };
const FAMILIES = entries(tokens.topic).map(([k]) => k);

// [foreground, background, kind, where it is used, looks (default: all)].
// `topic.*` expands to every family. Pairs follow design/DESIGN.md and design/looks/world/tokens.md.
const PAIRS: Array<[string, string, Kind, string, string[]?]> = [
  // Body text and headings
  ...(['color.canvas', 'color.card', 'color.soft', 'color.hint', 'accent.action-soft', 'color.success-soft', 'color.retry-soft', 'color.star-soft', 'color.strong-soft', 'accent.sparky', 'accent.hl', 'accent.hl-mint', 'topic.*.wash'] as const).map(
    (bg) => ['color.ink', bg, 'text', 'body text, headings, labels'] as [string, string, Kind, string],
  ),
  // Second-line text
  ...(['color.canvas', 'color.card', 'color.soft', 'accent.action-soft', 'color.success-soft', 'color.retry-soft', 'color.hint'] as const).map(
    (bg) => ['color.ink-muted', bg, 'text', 'second-line text'] as [string, string, Kind, string],
  ),
  // White text on fills
  ['color.card', 'color.action', 'text', 'primary button'],
  ['color.card', 'color.action-dark', 'text', 'primary button, pressed'],
  ['color.card', 'color.success', 'text', 'good button, Done ribbon'],
  ['color.card', 'color.retry', 'text', 'retry badge'],
  ['color.card', 'color.ink', 'text', 'ink header bar (Notebook)'],
  ['color.card', 'accent.night', 'text', 'rail, phone header, lesson frame'],
  ['color.card', 'accent.night-2', 'text', 'Sparky tip card on night'],
  ['accent.night-muted', 'accent.night', 'text', 'muted text on night'],
  ['accent.night-muted', 'accent.night-2', 'text', 'muted text in the tip card'],
  ['accent.sparky', 'accent.night', 'large', 'Sparky tip title on night'],
  ['accent.sparky', 'accent.night-2', 'large', 'Sparky tip title on the tip card'],
  // Meaning colours as text
  ['color.action', 'color.card', 'text', 'quiet button, links'],
  ['color.action', 'color.canvas', 'text', 'quiet button, links on paper'],
  ['color.action-dark', 'accent.action-soft', 'text', 'Next pill, action pill'],
  ['color.success', 'color.success-soft', 'text', 'right-answer text'],
  ['color.success', 'color.card', 'text', 'right-answer word on a card'],
  ['color.retry', 'color.card', 'text', 'Not this one pill'],
  ['color.retry', 'color.retry-soft', 'text', 'not-quite heading'],
  ['color.hint-ink', 'color.hint', 'text', 'hint text'],
  ['color.star-ink', 'color.star-soft', 'text', 'XP chip, gold pill'],
  ['color.star-ink', 'color.card', 'text', '+XP earned'],
  ['color.strong', 'color.strong-soft', 'text', 'strong band, report rows'],
  ['color.strong', 'color.card', 'text', 'strong band word'],
  ['color.ink-muted', 'color.strong-soft', 'text', 'Adventure camp: the "learned with Sparky" tile'],
  // Topic families: text is always deep
  ['topic.*.deep', 'color.card', 'text', 'family text on a card'],
  ['topic.*.deep', 'color.canvas', 'text', 'family text on paper'],
  ['topic.*.deep', 'topic.*.wash', 'text', 'family pill, chapter tile'],
  // UI marks
  ['color.line-strong', 'color.card', 'ui', 'option, secondary button, input outline'],
  ['color.line-strong', 'color.canvas', 'ui', 'outline on paper'],
  ['color.line-strong', 'color.soft', 'ui', 'empty mastery dot on soft'],
  ['color.line-control', 'color.card', 'ui', 'icon button outline (Adventure; Notebook keeps the faint line)', ['world']],
  ['color.line-control', 'color.canvas', 'ui', 'icon button outline on paper (Adventure)', ['world']],
  ['color.focus-ring', 'color.card', 'ui', 'focus ring on cards'],
  ['color.focus-ring', 'color.canvas', 'ui', 'focus ring on paper'],
  ['color.focus-ring', 'color.soft', 'ui', 'focus ring on soft fills'],
  ['color.focus-ring-dark', 'color.ink', 'ui', 'focus ring on ink'],
  ['color.focus-ring-dark', 'accent.night', 'ui', 'focus ring on night'],
  ['color.focus-ring-dark', 'accent.night-2', 'ui', 'focus ring on the tip card on night'],
  ['color.retry', 'color.retry-soft', 'ui', 'outline of the missed option'],
  ['color.success', 'color.success-soft', 'ui', 'outline of the right option'],
  ['color.hint-edge', 'color.hint', 'ui', 'dashed edge of a hint'],
  ['color.action', 'color.soft', 'ui', 'progress fill against its track'],
  // Topic sticker emblem: ink on the mid face in Notebook, deep on the tint face in Adventure
  ['color.ink', 'topic.*.tint', 'ui', 'sticker emblem (Notebook)', ['notebook']],
  ['color.card', 'topic.*.deep', 'text', 'ribbon stamp words on the family deep colour (Adventure)', ['world']],
  ['topic.*.deep', 'topic.*.tint', 'ui', 'sticker emblem (Adventure)', ['world']],
  ['topic.*.deep', 'topic.*.tint', 'large', 'a stop number or big word on the tint face (Adventure)', ['world']],
  // Fills the parts set with dark text on them
  ['color.ink', 'color.star', 'text', 'reward button (Button reward)'],
  ['literal.white', 'color.retry', 'text', 'retry button (Button retry)'],
];

describe('design tokens: contrast in every look', () => {
  for (const look of LOOKS) {
    it(`every text and UI pair passes in ${look}`, () => {
      const failures: string[] = [];
      let checked = 0;
      for (const [fg, bg, kind, where, only] of PAIRS) {
        if (only && !only.includes(look)) continue;
        const fams = fg.includes('*') || bg.includes('*') ? FAMILIES : [''];
        for (const fam of fams) {
          const f = fg.replace('*', fam);
          const b = bg.replace('*', fam);
          const ratio = contrast(tokenValue(f, look), tokenValue(b, look));
          checked++;
          if (ratio < NEEDS[kind]) failures.push(`${f} on ${b} (${where}): ${ratio.toFixed(2)}:1, needs ${NEEDS[kind]}:1`);
        }
      }
      expect(checked).toBeGreaterThan(60);
      expect(failures, failures.join('\n')).toEqual([]);
    });
  }

  it('the contrast formula matches known WCAG values', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#4f46e5', '#ffffff')).toBeCloseTo(6.29, 2);
    expect(contrast('#1d2a4d', '#fff9f0')).toBeCloseTo(13.46, 2);
  });

  for (const look of LOOKS) {
    it(`every text/fill pair read from the shared parts and globals.css passes in ${look}`, () => {
      const failures: string[] = [];
      for (const p of DERIVED) {
        const fams = p.fg.includes('*') || p.bg.includes('*') ? FAMILIES : [''];
        for (const fam of fams) {
          const f = p.fg.replace('*', fam);
          const b = p.bg.replace('*', fam);
          const bg = tokenValue(b, look);
          const fg = p.alpha !== undefined ? blend(tokenValue(f, look), bg, p.alpha) : tokenValue(f, look);
          const ratio = contrast(fg, bg);
          if (ratio < NEEDS.text) {
            failures.push(
              `${f}${p.alpha !== undefined ? ` at ${Math.round(p.alpha * 100)}%` : ''} on ${b}: ${ratio.toFixed(2)}:1, needs 4.5:1 (${p.where.slice(0, 4).join(', ')})`,
            );
          }
        }
      }
      expect(
        failures,
        `Text in these colours sits on these fills in the shared parts, and is too faint in ${look}.\n` +
          `Change the token value in design/tokens.json (then python scripts/build_tokens.py), or the part's classes.\n` +
          `If the pair is not real (the reader guessed wrong, e.g. the text never shows on that fill), add it to NOT_A_PAIR with the reason.\n  ` +
          failures.join('\n  '),
      ).toEqual([]);
    });
  }

  it('the reader still finds the pairs the parts use (so the check above is not empty)', () => {
    const have = new Set(DERIVED.map((p) => `${p.fg} on ${p.bg}${p.alpha !== undefined ? ` @${p.alpha}` : ''}`));
    for (const known of [
      'color.ink on color.card', // ui-btn, ui-iconbtn, Card
      'color.card on color.action', // ui-btn-primary
      'color.hint-ink on color.hint', // ui-hint, note
      'color.ink-muted on color.soft', // disabled button
      // The stamp in a topic scope is no longer read from globals.css: its colours are a color-mix()
      // switched by --raised (deep on wash in Notebook, white on deep in Adventure). Both pairs are in
      // the hand-kept list below instead.
    ]) {
      expect(have.has(known), `the reader no longer finds "${known}"; check derivedPairs() still understands globals.css`).toBe(true);
    }
    // Words on the navigation surface (header bar, rail, Sparky's bar), read through JSX nesting.
    expect(
      DERIVED.some((p) => p.bg === 'accent.night'),
      'the reader finds no text on the night surface; check pairsInFile() still follows nesting in the shell parts',
    ).toBe(true);
    expect(DERIVED.length).toBeGreaterThanOrEqual(20);
  });

  it('the reader keeps class strings apart, follows nesting and skips see-through fills', () => {
    const src = `
      const A = () => (
        <div className="bg-night">
          <p className="text-card">Hi</p>
          <span className={on ? 'bg-action text-card' : 'bg-card text-ink'} />
          <i className="bg-card/10 text-card">x</i>
          <b className="text-night-muted/70 hover:bg-soft hover:text-ink">y</b>
        </div>
      );
      const T = { primary: 'bg-success text-card' };`;
    const got = pairsInFile(src, 'probe.tsx').map((p) => `${p.fg} on ${p.bg}${p.alpha !== undefined ? ` @${p.alpha}` : ''}`);
    expect(new Set(got)).toEqual(
      new Set([
        'color.card on accent.night',
        'color.card on color.action',
        'color.ink on color.card',
        'accent.night-muted on accent.night @0.7',
        'color.ink on color.soft',
        'color.card on color.success',
      ]),
    );
  });

  it("Adventure's Number orange stays apart from the star gold and Sparky's gold (owner decision, 30 Dec)", () => {
    // The first Adventure value was an amber about 5 from color.star, with a wash almost equal to
    // color.star-soft. The owner asked for it to move towards orange. It must also stay apart from
    // the Parts family (Fraction Orchard), which is the next colour round the wheel.
    const orange = value('topic.number.mid', 'world');
    expect(deltaE(orange, value('accent.sparky', 'world'))).toBeGreaterThanOrEqual(10);
    expect(deltaE(orange, value('color.star', 'world'))).toBeGreaterThanOrEqual(10);
    expect(deltaE(orange, value('topic.parts.mid', 'world'))).toBeGreaterThanOrEqual(10);
    expect(deltaE(value('topic.number.wash', 'world'), value('color.star-soft', 'world'))).toBeGreaterThanOrEqual(5);
    const amber = orange;
    // The number family's text is its deep brown, never the orange.
    expect(contrast(value('topic.number.deep', 'world'), amber)).toBeGreaterThanOrEqual(3);
  });
});

// ── Pairs derived from the code ───────────────────────────────────────────────

const LITERAL: Record<string, string> = { white: '#ffffff', black: '#000000' };

/** Tailwind colour name (`ink-muted`, `topic-parts-deep`, `night-2`) -> token path. */
const CLASS_TOKEN = (() => {
  const byVar = new Map<string, string>();
  for (const g of ['color', 'topic', 'accent']) for (const [p] of allTokens(g)) byVar.set(cssVar(p), p);
  const out = new Map<string, string>();
  const colors = (tailwindConfig.theme?.extend?.colors ?? {}) as Record<string, string | Record<string, string>>;
  const add = (name: string, val: string) => {
    const m = /var\((--color-[\w-]+?)-rgb\)/.exec(val);
    if (m && byVar.has(m[1])) out.set(name, byVar.get(m[1]) as string);
  };
  for (const [k, v] of Object.entries(colors)) {
    if (typeof v === 'string') add(k, v);
    else for (const [s, val] of Object.entries(v)) add(s === 'DEFAULT' ? k : `${k}-${s}`, val);
  }
  for (const k of Object.keys(LITERAL)) out.set(k, `literal.${k}`);
  return out;
})();

function tokenValue(p: string, look: string): string {
  return p.startsWith('literal.') ? LITERAL[p.slice(8)] : value(p, look);
}

/** a over b at opacity `alpha` (0..1), both #rrggbb. */
function blend(a: string, b: string, alpha: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i, 3 + i), 16);
  return '#' + [0, 2, 4].map((i) => Math.round(ch(a, i) * alpha + ch(b, i) * (1 - alpha)).toString(16).padStart(2, '0')).join('');
}

/** Split `tab:hover:bg-x` into variants and the utility (colons inside [...] are not separators). */
function splitVariants(cls: string): [string, string] {
  let depth = 0;
  let last = -1;
  for (let k = 0; k < cls.length; k++) {
    if (cls[k] === '[') depth++;
    else if (cls[k] === ']') depth--;
    else if (cls[k] === ':' && depth === 0) last = k;
  }
  return last < 0 ? ['', cls] : [cls.slice(0, last).split(':').sort().join(':'), cls.slice(last + 1)];
}

interface Derived { fg: string; bg: string; alpha?: number; where: string[] }

type Uses = Map<string, Array<{ t: string; a?: number }>>;
interface Style { text: Uses; bg: Uses }

/** The text and fill colours a class list sets, by variant (`''`, `hover`, `tab`, `disabled:tab`). */
function styleOf(chunk: string): Style {
  const style: Style = { text: new Map(), bg: new Map() };
  for (const cls of chunk.split(/\s+/)) {
    const [variant, util] = splitVariants(cls.replace(/^!/, ''));
    const m = /^!?(text|bg)-([a-z0-9-]+)(?:\/(\d+))?$/.exec(util);
    if (!m) continue;
    const t = CLASS_TOKEN.get(m[2]);
    if (!t) continue;
    const map = m[1] === 'text' ? style.text : style.bg;
    const list = map.get(variant) ?? [];
    list.push({ t, a: m[3] ? Number(m[3]) / 100 : undefined });
    map.set(variant, list);
  }
  return style;
}

function merge(styles: Style[]): Style {
  const out: Style = { text: new Map(), bg: new Map() };
  for (const s of styles) for (const k of ['text', 'bg'] as const) for (const [v, l] of Array.from(s[k])) out[k].set(v, [...(out[k].get(v) ?? []), ...l]);
  return out;
}

/**
 * Text on fill for every variant either side sets. The text falls back to its base; the fill to
 * its base, then to the enclosing element's fill (`outer`).
 */
function pairsOf(text: Uses, bg: Uses, outer?: Uses): Array<{ fg: string; bg: string; alpha?: number }> {
  const out: Array<{ fg: string; bg: string; alpha?: number }> = [];
  const keys = new Set([...Array.from(text.keys()), ...Array.from(bg.keys())]);
  for (const k of Array.from(keys)) {
    const fills = bg.get(k) ?? bg.get('') ?? outer?.get(k) ?? outer?.get('') ?? [];
    for (const f of text.get(k) ?? text.get('') ?? []) for (const b of fills) {
      if (b.a !== undefined) continue; // a see-through fill: what is behind it is not known here
      out.push({ fg: f.t, bg: b.t, alpha: f.a });
    }
  }
  return out;
}

/** Every class-list string inside a className={...} expression, each kept apart. */
function classChunks(init: ts.Node): string[] {
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) out.push(n.text);
    else if (ts.isTemplateExpression(n)) {
      out.push(n.head.text);
      for (const span of n.templateSpans) { visit(span.expression); out.push(span.literal.text); }
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(init);
  return out.filter((c) => /\b(?:text|bg)-/.test(c));
}

/**
 * Text/fill pairs in one .tsx file, read from its JSX:
 * - a class string that sets both a text and a fill colour pairs them (strings in a
 *   className are kept apart, so `on ? 'bg-action text-card' : 'bg-card text-ink'` gives two pairs, not four);
 * - a text colour with no fill in its own string pairs with the element's other fills, else with the
 *   nearest enclosing element that sets a fill (the night bar's labels);
 * - a fill with no text colour on an element that holds text pairs with the nearest enclosing text colour;
 * - any other string in the file (variant tables, helpers) that sets both a text and a fill colour.
 */
function pairsInFile(src: string, file: string): Array<{ fg: string; bg: string; alpha?: number }> {
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: Array<{ fg: string; bg: string; alpha?: number }> = [];
  const walk = (node: ts.Node, up: Style[]) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node;
      const attr = opening.attributes.properties.find(
        (p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText(sf) === 'className' && !!p.initializer,
      );
      const styles = attr?.initializer ? classChunks(attr.initializer).map(styleOf) : [];
      const own = merge(styles);
      const fillUp = [...up].reverse().find((s) => s.bg.size > 0);
      const textUp = [...up].reverse().find((s) => s.text.size > 0);
      for (const s of styles) {
        if (s.text.size && s.bg.size) out.push(...pairsOf(s.text, s.bg, fillUp?.bg));
        else if (s.text.size) out.push(...pairsOf(s.text, own.bg, fillUp?.bg));
      }
      const holdsText =
        ts.isJsxElement(node) && node.children.some((c) => (ts.isJsxText(c) && c.text.trim() !== '') || (ts.isJsxExpression(c) && !!c.expression));
      if (own.bg.size && !own.text.size && holdsText && textUp) out.push(...pairsOf(textUp.text, own.bg));
      const next = styles.length ? [...up, own] : up;
      if (ts.isJsxElement(node)) node.children.forEach((c) => walk(c, next));
      for (const p of opening.attributes.properties) ts.forEachChild(p, (c) => walk(c, next));
      return;
    }
    ts.forEachChild(node, (c) => walk(c, up));
  };
  walk(sf, []);
  // Any class string anywhere in the file (variant tables, helpers) that sets both.
  for (const chunk of classChunks(sf)) {
    const st = styleOf(chunk);
    if (st.text.size && st.bg.size) out.push(...pairsOf(st.text, st.bg));
  }
  return out;
}

function tsxUnder(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) { if (name !== '__tests__') tsxUnder(full, out); }
    else if (full.endsWith('.tsx')) out.push(full);
  }
  return out;
}

const T_VARS: Record<string, string> = { '--t': 'mid', '--t-deep': 'deep', '--t-wash': 'wash' };

/** The token a CSS value reads: var(--color-x) or a topic scope variable (any family), else null. */
function cssValueToken(v: string): string | null {
  const m = /^var\((--[\w-]+)(?:,\s*(.+))?\)$/.exec(v.trim());
  if (!m) return null;
  if (T_VARS[m[1]]) return `topic.*.${T_VARS[m[1]]}`;
  const name = m[1].replace(/^--color-/, '');
  if (m[1].startsWith('--color-') && CLASS_TOKEN.has(name)) return CLASS_TOKEN.get(name) as string;
  return m[2] ? cssValueToken(m[2]) : null;
}

/** Where pairs come from: the shared parts and the shell (class lists), and globals.css (rules). */
const PART_DIRS = ['src/components/ui', 'src/components/shell', 'src/components/look', 'src/components/places'];
const PART_FILES = ['src/components/BottomNav.tsx'];

function derivedPairs(): Derived[] {
  const found = new Map<string, Derived>();
  const note = (fg: string, bg: string, alpha: number | undefined, where: string) => {
    const key = `${fg}|${bg}|${alpha ?? ''}`;
    const d = found.get(key) ?? { fg, bg, alpha, where: [] };
    if (!d.where.includes(where)) d.where.push(where);
    found.set(key, d);
  };
  const files = [
    ...PART_DIRS.filter((d) => existsSync(path.join(ROOT, d))).flatMap((d) => tsxUnder(path.join(ROOT, d))),
    ...PART_FILES.map((f) => path.join(ROOT, f)),
  ];
  for (const f of files) {
    const rel = path.relative(ROOT, f).split(path.sep).join('/');
    for (const p of pairsInFile(readFileSync(f, 'utf8'), rel)) note(p.fg, p.bg, p.alpha, rel);
  }
  const g = readFileSync(path.join(ROOT, 'src/app/globals.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of Array.from(g.matchAll(/([^{};]+)\{([^{}]*)\}/g))) {
    const decl = new Map<string, string>();
    for (const d of Array.from(m[2].matchAll(/(?:^|;)\s*([\w-]+)\s*:\s*([^;]+)/g))) decl.set(d[1], d[2].trim());
    const fg = decl.get('color');
    const bgv = decl.get('background-color') ?? decl.get('background');
    if (!fg || !bgv) continue;
    const f = cssValueToken(fg);
    const b = cssValueToken(bgv);
    if (f && b) note(f, b, undefined, `globals.css ${m[1].trim()}`);
  }
  return Array.from(found.values());
}

/**
 * Pairs the reader finds that are not real, each with the reason. Keep this short: a pair
 * belongs here only when the text can never show on that fill.
 */
const NOT_A_PAIR: Array<[fg: string, bg: string, reason: string]> = [];

const DERIVED: Derived[] = derivedPairs().filter(
  (p) => !NOT_A_PAIR.some(([fg, bg]) => fg === p.fg && bg === p.bg),
);
