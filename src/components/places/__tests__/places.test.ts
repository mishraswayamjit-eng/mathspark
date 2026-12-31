import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as React from 'react';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TOPIC_FAMILIES, type TopicFamily } from '@/data/topicColors';
import PlaceScene, { PlaceEmblem, PlaceSign, PLACES, PLACE_NAMES, resolvePlace } from '@/components/places/PlaceScene';
import SeaMap, { MAP_ORDER, MAP_SPOTS, pebblesFor } from '@/components/places/SeaMap';
import { placeVars } from '@/components/places/palette';
import type { PlaceProps } from '@/components/places/shapes';
import BalanceBay from '@/components/places/BalanceBay';
import DotDunes from '@/components/places/DotDunes';
import FractionOrchard from '@/components/places/FractionOrchard';
import MixingMarket from '@/components/places/MixingMarket';
import ShapePeaks from '@/components/places/ShapePeaks';

// Vitest compiles JSX with the classic runtime (see components/ui/__tests__/icon.test.ts).
Object.assign(globalThis, { React });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const html = <P,>(C: ComponentType<P>, props: P): string => renderToStaticMarkup(createElement(C as ComponentType<any>, props as any));

const VARIANTS = ['hero', 'card', 'band', 'thumb', 'emblem'] as const;
const DIR = path.resolve(__dirname, '..');
const SOURCES = fs.readdirSync(DIR).filter((f) => /\.(tsx?|css)$/.test(f)).map((f) => ({ f, text: fs.readFileSync(path.join(DIR, f), 'utf8') }));

describe('the hero signpost', () => {
  it('a hero drawn with sign={false} has no words; PlaceSign carries the name as page text', () => {
    for (const fam of TOPIC_FAMILIES) {
      expect(html(PlaceScene, { family: fam, variant: 'hero', sign: false })).not.toContain('<text');
      expect(html(PlaceSign, { family: fam })).toContain(`>${PLACE_NAMES[fam]}<`);
    }
  });
});

describe('place scenes', () => {
  it('has one place per topic family, each with its own name', () => {
    expect(Object.keys(PLACES).sort()).toEqual([...TOPIC_FAMILIES].sort());
    expect(PLACE_NAMES).toEqual({
      parts: 'Fraction Orchard',
      algebra: 'Balance Bay',
      number: 'Dot Dunes',
      comparing: 'Mixing Market',
      shape: 'Shape Peaks',
    });
    for (const fam of TOPIC_FAMILIES) expect(PLACES[fam].key).toBe(fam);
  });

  it('draws every place in every variant, decorative by default', () => {
    for (const fam of TOPIC_FAMILIES) {
      for (const variant of VARIANTS) {
        const out = html(PlaceScene, { family: fam, variant });
        expect(out, `${fam} ${variant}`).toMatch(/^<svg/);
        expect(out).toContain(`data-place="${fam}"`);
        expect(out).toContain(`data-variant="${variant}"`);
        expect(out).toContain('aria-hidden="true"');
        expect(out).not.toContain('role="img"');
        expect(out).not.toContain('NaN');
        expect(out).not.toContain('undefined');
      }
    }
  });

  it('the named components match PlaceScene', () => {
    const named: Record<TopicFamily, ComponentType<PlaceProps>> = {
      parts: FractionOrchard, algebra: BalanceBay, number: DotDunes, comparing: MixingMarket, shape: ShapePeaks,
    };
    for (const fam of TOPIC_FAMILIES) {
      expect(html(named[fam], { variant: 'card' as const })).toBe(html(PlaceScene, { family: fam, variant: 'card' }));
    }
  });

  it('becomes an image with a name only when given a label', () => {
    const out = html(PlaceScene, { family: 'shape', variant: 'thumb', label: 'Mountains' });
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="Mountains"');
    expect(out).not.toContain('aria-hidden');
  });

  it('shows the place name only on the hero signpost', () => {
    for (const fam of TOPIC_FAMILIES) {
      expect(html(PlaceScene, { family: fam, variant: 'hero' })).toContain(`>${PLACE_NAMES[fam]}</text>`);
      for (const variant of ['card', 'band', 'thumb', 'emblem'] as const) {
        const out = html(PlaceScene, { family: fam, variant });
        expect(out, `${fam} ${variant}`).not.toContain('<text');
      }
    }
  });

  it('picks the place from a topic id, and falls back for tests and unknown families', () => {
    expect(resolvePlace(undefined, 'gr5_fractions')).toBe('parts');
    expect(resolvePlace(undefined, 'gr5_equations')).toBe('algebra');
    expect(resolvePlace('tests')).toBe('tests');
    expect(resolvePlace('volcano')).toBeNull();
    expect(html(PlaceScene, { topic: 'gr5_angles', variant: 'card' })).toContain('data-place="shape"');
    for (const variant of VARIANTS) {
      const tests = html(PlaceScene, { family: 'tests', variant });
      expect(tests).toContain('data-fallback="true"');
      expect(tests).toContain('data-place="tests"');
      expect(html(PlaceScene, { family: 'volcano', variant })).toContain('data-place="neutral"');
    }
  });

  it('draws an emblem at the size asked for', () => {
    const out = html(PlaceEmblem, { family: 'tests', size: 40 });
    expect(out).toContain('width="40"');
    expect(out).toContain('height="40"');
    expect(out).toContain('viewBox="0 0 100 100"');
  });

  it('only animates when asked to', () => {
    expect(html(PlaceScene, { family: 'algebra', variant: 'hero' })).not.toMatch(/class="[^"]*idle/);
    expect(html(PlaceScene, { family: 'algebra', variant: 'hero', idle: true })).toMatch(/class="[^"]*idle/);
  });
});

describe('place colours', () => {
  it('read only CSS variables that tokens.css defines', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../../../app/tokens.css'), 'utf8');
    for (const key of [...TOPIC_FAMILIES, 'tests', 'neutral'] as const) {
      for (const value of Object.values(placeVars(key))) {
        for (const ref of String(value).match(/var\(--[a-z0-9-]+\)/g) || []) {
          const name = ref.slice(4, -1);
          expect(css, `${key} reads ${name}`).toContain(`${name}:`);
        }
      }
    }
  });

  it('never use the right or not-quite colours', () => {
    for (const { f, text } of SOURCES) {
      expect(text, f).not.toMatch(/--color-(success|retry)/);
    }
  });

  it('have no colour literals and never name a look', () => {
    for (const { f, text } of SOURCES) {
      expect(text, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(text, f).not.toMatch(/\brgba?\(|\bhsla?\(/);
      expect(text, f).not.toMatch(/data-look|useLook|['"](world|notebook)['"]/);
    }
  });
});

describe('sea map', () => {
  it('draws five islands in each arrangement, and no words of its own', () => {
    const out = html(SeaMap, {});
    expect((out.match(/data-island="/g) || []).length).toBe(10);
    for (const fam of MAP_ORDER) expect(out).toContain(`data-island="${fam}"`);
    expect(out).not.toContain('<text');
    expect(out).toContain('aria-hidden="true"');
  });

  it('rings the current place and shows progress as five pebbles', () => {
    const out = html(SeaMap, { current: 'parts', progress: { number: 0.8, shape: 0 } });
    expect((out.match(/data-current="true"/g) || []).length).toBe(2);
    expect(out).toContain('data-pebbles="4"');
    expect(out).toContain('data-pebbles="0"');
    expect((out.match(/data-pebbles=/g) || []).length).toBe(4); // two places × two arrangements
  });

  it('turns progress into pebbles', () => {
    expect(pebblesFor(0)).toBe(0);
    expect(pebblesFor(0.5)).toBe(3);
    expect(pebblesFor(1)).toBe(5);
    expect(pebblesFor(7)).toBe(5);
    expect(pebblesFor(-1)).toBe(0);
    expect(pebblesFor(Number.NaN)).toBe(0);
  });

  it('places each label once, under its island', () => {
    const out = html(SeaMap, { labels: { algebra: 'Algebra', number: 'Number' } });
    expect((out.match(/data-map-label=/g) || []).length).toBe(2);
    expect((out.match(/>Algebra</g) || []).length).toBe(1);
  });

  it('keeps every island inside the map', () => {
    for (const [layout, spots] of Object.entries(MAP_SPOTS)) {
      const [w, h] = layout === 'wide' ? [1000, 300] : [600, 480];
      for (const fam of MAP_ORDER) {
        const p = spots[fam];
        expect(p.x - 90, `${layout} ${fam}`).toBeGreaterThan(0);
        expect(p.x + 90).toBeLessThan(w);
        expect(p.y - 110).toBeGreaterThan(0);
        expect(p.y + 60).toBeLessThan(h);
      }
    }
  });

  it('tells each label how far up and how wide its island reaches (for a 48px-plus tap area)', () => {
    const out = html(SeaMap, { current: 'algebra', labels: { algebra: 'Algebra', number: 'Number' } });
    const reach = (fam: string, v: string) => {
      const m = out.match(new RegExp(`--${v}:([0-9.]+)cqw[^"]*"[^>]*data-map-label="${fam}"`)) || out.match(new RegExp(`data-map-label="${fam}"[^>]*--${v}:([0-9.]+)cqw`));
      return m ? Number(m[1]) : NaN;
    };
    for (const v of ['reach-uw', 'reach-ww', 'reach-un', 'reach-wn']) expect(reach('number', v), v).toBeGreaterThan(5);
    // the current island's pin stands higher, so its reach is taller
    expect(reach('algebra', 'reach-uw')).toBeGreaterThan(reach('number', 'reach-uw'));
  });

  it('takes a spoken description when given one', () => {
    const out = html(SeaMap, { label: 'A map of five islands' });
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="A map of five islands"');
  });
});
