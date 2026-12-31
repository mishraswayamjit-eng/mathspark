import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';

/**
 * The two looks (design/DESIGN.md, "Looks"): Notebook (`notebook`) and Adventure (`world`).
 *
 * 1. Every look-scoped token has a value for every look, and nothing else.
 * 2. src/app/tokens.css says what design/tokens.json says: :root holds the Notebook values
 *    (the default), and each [data-look] block holds every look-scoped token for that look.
 *    If this fails after editing tokens.json, run `python scripts/build_tokens.py`.
 * 3. Every text/background pair the app uses meets WCAG contrast in BOTH looks, worked out
 *    here from the token values: 4.5:1 for text, 3:1 for large text and for UI marks
 *    (outlines, focus rings, emblems that carry meaning).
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
  ['color.retry', 'color.retry-soft', 'ui', 'outline of the missed option'],
  ['color.success', 'color.success-soft', 'ui', 'outline of the right option'],
  ['color.hint-edge', 'color.hint', 'ui', 'dashed edge of a hint'],
  ['color.action', 'color.soft', 'ui', 'progress fill against its track'],
  // Topic sticker emblem: ink on the mid face in Notebook, deep on the tint face in Adventure
  ['color.ink', 'topic.*.tint', 'ui', 'sticker emblem (Notebook)', ['notebook']],
  ['topic.*.deep', 'topic.*.tint', 'ui', 'sticker emblem (Adventure)', ['world']],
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
          const ratio = contrast(value(f, look), value(b, look));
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
