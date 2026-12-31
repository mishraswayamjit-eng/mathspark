import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createHash } from 'crypto';
import Sparky, { SparkyArt, SPARKY_LITERAL_PALETTE, SPARKY_WORLD_LITERAL_PALETTE } from '../Sparky';
import { SPARKY_DRESSES, SPARKY_FACES, SPARKY_MOODS, type SparkyDress, type SparkyMood } from '../sparkyMoods';

// Vitest compiles JSX with the classic runtime (see ui/__tests__/icon.test.ts).
Object.assign(globalThis, { React });

type Props = { mood?: SparkyMood; size?: number; idle?: boolean; look?: SparkyDress; className?: string };
const html = (props: Props): string => renderToStaticMarkup(createElement(Sparky, props));

// One size in each detail band and on each edge (tiny < 40, small 40 to 63, full 64+).
const SIZES = [24, 32, 39, 40, 48, 56, 63, 64, 72, 96, 120, 160];

/** The text of the <style> element, or '' when there is none. */
function styleText(markup: string): string {
  const m = /<style>([\s\S]*?)<\/style>/.exec(markup);
  return m ? m[1] : '';
}

/** Removes `@media (prefers-reduced-motion: no-preference){ ... }` (balanced braces). */
function withoutMotionBlock(css: string): string {
  const head = '@media (prefers-reduced-motion: no-preference){';
  const i = css.indexOf(head);
  if (i < 0) return css;
  let depth = 1;
  let j = i + head.length;
  for (; j < css.length && depth > 0; j++) {
    if (css[j] === '{') depth++;
    else if (css[j] === '}') depth--;
  }
  return css.slice(0, i) + css.slice(j);
}

describe('Sparky in both dresses', () => {
  it('draws every mood in both dresses at every size', () => {
    for (const look of SPARKY_DRESSES) {
      for (const mood of SPARKY_MOODS) {
        for (const size of SIZES) {
          const out = html({ mood, size, look });
          expect(out.startsWith('<svg'), `${look} ${mood} ${size}`).toBe(true);
          expect(out).toContain(`width="${size}"`);
          // The body is drawn: Notebook reads the sunflower token, world the gold.
          if (look === 'world') {
            expect(out, `${mood} ${size}`).toContain('var(--color-sparky-gold, #ffc233)');
            expect(out).toContain('var(--color-sparky-gold-edge, #d99a00)');
            expect(out).not.toContain('var(--color-sparky,');
          } else {
            expect(out, `${mood} ${size}`).toContain('var(--color-sparky, #ffc83d)');
            expect(out).not.toContain('--color-sparky-gold');
          }
        }
      }
    }
  });

  it('gives each face its own drawing in the world dress', () => {
    const drawn = new Set(SPARKY_FACES.map((face) => html({ mood: face, size: 96, look: 'world' })));
    expect(drawn.size).toBe(SPARKY_FACES.length);
    const small = new Set(SPARKY_FACES.map((face) => html({ mood: face, size: 56, look: 'world' })));
    expect(small.size).toBe(SPARKY_FACES.length);
  });

  it('keeps the same frame (size and viewBox) in both dresses', () => {
    for (const size of SIZES) {
      const frame = (look: SparkyDress) => /<svg[^>]*>/.exec(html({ mood: 'hello', size, look }))![0];
      expect(frame('world')).toBe(frame('notebook'));
    }
  });

  it('renders both dresses by default and lets CSS pick one from data-look', () => {
    const out = html({ mood: 'kind', size: 72 });
    expect(out).toContain('class="sparky-dress-notebook"');
    expect(out).toContain('class="sparky-dress-world"');
    expect(out.indexOf('sparky-dress-notebook')).toBeLessThan(out.indexOf('sparky-dress-world'));
    const css = styleText(out);
    expect(css).toContain('[data-look=world]{--sparky-show-notebook:none;--sparky-show-world:inline}');
    expect(css).toContain('[data-look=notebook]{--sparky-show-notebook:inline;--sparky-show-world:none}');
    // With no data-look anywhere, Notebook shows and world hides.
    expect(css).toContain('.sparky-dress-notebook{display:var(--sparky-show-notebook,inline)}');
    expect(css).toContain('.sparky-dress-world{display:var(--sparky-show-world,none)}');
  });

  it('draws only the forced dress when look is given', () => {
    expect(html({ look: 'world' })).not.toContain('var(--color-sparky,');
    expect(html({ look: 'notebook' })).not.toContain('--color-sparky-gold');
    expect(html({ look: 'world' })).not.toContain('sparky-dress-');
  });
});

describe('Sparky accessible name', () => {
  it('is "Sparky <mood>" on one img, whatever the dress', () => {
    for (const mood of SPARKY_MOODS) {
      for (const look of [undefined, ...SPARKY_DRESSES]) {
        const out = html({ mood, size: 56, look });
        expect(out.match(/role="img"/g)).toHaveLength(1);
        expect(out.match(/aria-label="[^"]*"/g)).toEqual([`aria-label="Sparky ${mood}"`]);
      }
    }
  });

  it('defaults to "Sparky happy"', () => {
    expect(html({})).toContain('aria-label="Sparky happy"');
  });
});

describe('Notebook Sparky is unchanged', () => {
  // SHA-256 of the markup the Notebook Sparky drew before the world dress was
  // added (branch world at c922bb4), for every mood at every size above. With
  // look="notebook" and no idle, the markup must be byte for byte the same.
  const BEFORE = '32916310edd4c21ed57767799c19c6e60d6ee781aca2e7771ca723771fa4fe92';

  it('draws exactly the same markup as before', () => {
    const parts: string[] = [];
    for (const mood of SPARKY_MOODS) for (const size of SIZES) parts.push(html({ mood, size, look: 'notebook' }));
    expect(createHash('sha256').update(parts.join('\n')).digest('hex')).toBe(BEFORE);
  });

  it('draws the same Notebook group inside the default (both dresses) markup', () => {
    for (const mood of SPARKY_MOODS) {
      const forced = html({ mood, size: 96, look: 'notebook' });
      const inner = forced.replace(/^<svg[^>]*><g>/, '').replace(/<\/g><\/svg>$/, '');
      expect(html({ mood, size: 96 })).toContain(`<g class="sparky-dress-notebook">${inner}</g>`);
    }
  });
});

describe('Sparky motion', () => {
  it('does not move unless idle is set', () => {
    for (const look of [undefined, ...SPARKY_DRESSES]) {
      expect(html({ mood: 'hello', look })).not.toContain('animation');
    }
  });

  it('moves only under prefers-reduced-motion: no-preference, in both dresses', () => {
    for (const look of [undefined, ...SPARKY_DRESSES]) {
      const css = styleText(html({ mood: 'hello', size: 96, idle: true, look }));
      expect(css).toContain('@media (prefers-reduced-motion: no-preference){');
      expect(css).toContain('animation');
      expect(withoutMotionBlock(css)).not.toMatch(/animation|@keyframes|transform/);
    }
  });

  it('wobbles in Notebook and bobs in the world dress', () => {
    const out = html({ mood: 'hello', size: 96, idle: true });
    expect(out).toContain('class="sparky-dress-notebook sparky-idle"');
    expect(out).toContain('class="sparky-dress-world sparky-bob"');
    expect(html({ idle: true, look: 'world' })).toContain('<g class="sparky-bob">');
  });
});

describe('SparkyArt for images', () => {
  it('draws the world dress with plain colours only (ImageResponse has no CSS variables)', () => {
    for (const face of SPARKY_FACES) {
      const out = renderToStaticMarkup(
        createElement('svg', null, SparkyArt({ dress: 'world', face, detail: 'full', palette: SPARKY_WORLD_LITERAL_PALETTE, outline: 4.2, faceStroke: 3.4 })),
      );
      expect(out).not.toContain('var(');
      expect(out).not.toContain('class=');
      expect(out).toContain('#ffc233');
    }
  });

  it('still draws the Notebook dress by default', () => {
    const out = renderToStaticMarkup(
      createElement('svg', null, SparkyArt({ face: 'hello', detail: 'full', palette: SPARKY_LITERAL_PALETTE, outline: 3.4, faceStroke: 3.2 })),
    );
    expect(out).toContain('#ffc83d');
    expect(out).not.toContain('#ffc233');
  });
});
