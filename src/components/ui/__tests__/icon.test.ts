import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Icon, { ICON_NAMES, type IconName } from '@/components/ui/Icon';
import { ICONS } from '@/components/ui/icons/paths';
import { ICON_FILL, ICON_TONES, ICON_TONE_NAMES } from '@/components/ui/iconTones';

// Vitest compiles JSX with the classic runtime (tsconfig keeps "jsx": "preserve"
// for Next), which calls the global React.createElement.
Object.assign(globalThis, { React });

const render = (props: Parameters<typeof Icon>[0]) => renderToStaticMarkup(createElement(Icon, props));

describe('icon set', () => {
  it('has a good number of icons and no duplicate names', () => {
    expect(ICON_NAMES.length).toBeGreaterThanOrEqual(55);
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
  });

  it('covers the names the Notebook plan asks for', () => {
    const required = [
      'home', 'learn', 'practise', 'progress',
      'fractions', 'equations', 'decimals', 'ratio', 'geometry', 'place-value', 'add-subtract', 'multiply-divide',
      'factors', 'integers', 'bodmas', 'squares', 'hcf-lcm', 'algebra', 'sequences', 'percentage', 'profit-loss',
      'interest', 'speed', 'angles', 'triangles', 'quadrilaterals', 'circle', 'time', 'data', 'ages', 'puzzle', 'measure',
      'play', 'pause', 'back', 'next', 'prev-step', 'next-step', 'replay', 'speed-dial', 'sound-on', 'sound-off',
      'close', 'hint', 'pencil-pad', 'flag', 'share', 'chevron-right', 'chevron-down', 'check', 'arrow-right',
      'camera', 'mic', 'send', 'settings',
      'streak', 'star', 'league', 'badge', 'trophy', 'lock', 'clock', 'calendar', 'target', 'rocket', 'search',
      'book', 'lightbulb', 'cards', 'chat',
      'child', 'parent',
    ];
    const missing = required.filter((n) => !(ICON_NAMES as readonly string[]).includes(n));
    expect(missing).toEqual([]);
  });

  it('gives every icon path data that is well formed', () => {
    for (const name of ICON_NAMES) {
      const def = ICONS[name] as { l: string; f?: string; fi?: string; s?: string };
      expect(def.l, name).toMatch(/^[Mm]/);
      for (const d of [def.l, def.f, def.fi, def.s]) {
        if (d === undefined) continue;
        expect(d, name).toMatch(/^[MmLlHhVvCcSsQqAaZz0-9.,\s-]+$/);
        expect(d, name).not.toMatch(/NaN|undefined/);
        // A lowercase moveto straight after closing a shape is relative to that
        // shape's start point: almost always a slip. Use an absolute M.
        expect(d, name).not.toMatch(/[Zz]\s*m/);
      }
    }
  });

  it('draws in currentColor and the fill variable only (no hard-coded colours)', () => {
    for (const name of ICON_NAMES) {
      for (const tone of [undefined, ...ICON_TONE_NAMES]) {
        const html = render({ name, tone });
        const paints = Array.from(html.matchAll(/\s(?:fill|stroke)="([^"]*)"/g), (m) => m[1]);
        for (const p of paints) expect(['none', 'currentColor', ICON_FILL], `${name} ${p}`).toContain(p);
        // The only colour literals allowed are the token fallbacks in iconTones.ts.
        let rest = html.split(ICON_FILL).join('');
        if (tone) rest = rest.split(ICON_TONES[tone]).join('');
        expect(rest, name).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
      }
    }
  });

  it('is decorative unless it is given a title', () => {
    const plain = render({ name: 'star' });
    expect(plain).toContain('aria-hidden="true"');
    expect(plain).toContain('focusable="false"');
    expect(plain).not.toContain('role=');

    const named = render({ name: 'star', title: 'Star' });
    expect(named).toContain('role="img"');
    expect(named).toContain('aria-label="Star"');
    expect(named).not.toContain('aria-hidden');
  });

  it('sets the fill variable only when a tone is given', () => {
    expect(render({ name: 'home' })).not.toContain('style=');
    expect(render({ name: 'home', tone: 'parts' })).toContain(`--icon-fill:${ICON_TONES.parts}`);
    expect(render({ name: 'home', size: 48 })).toContain('width="48"');
  });

  it('only uses icon names that exist, wherever <Icon name="…"> appears in src', () => {
    const root = path.resolve(__dirname, '../../..');
    const unknown: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.tsx')) {
          const text = fs.readFileSync(full, 'utf8');
          for (const m of Array.from(text.matchAll(/<Icon\b[^>]*?\bname=["']([^"']+)["']/g))) {
            if (!(ICON_NAMES as readonly string[]).includes(m[1])) unknown.push(`${path.relative(root, full)}: ${m[1]}`);
          }
        }
      }
    };
    walk(root);
    expect(unknown).toEqual([]);
  });

  it('exports the names as a type the compiler checks', () => {
    const n: IconName = 'streak';
    expect(ICON_NAMES).toContain(n);
  });
});
