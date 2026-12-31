import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as React from 'react';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ICON_TONES } from '@/components/ui/iconTones';
import Glyph, { isIconName } from '@/components/ui/Glyph';
import TopicSticker from '@/components/ui/TopicSticker';
import MasteryDots, { DOT_COUNT, MASTERY_DOTS } from '@/components/ui/MasteryDots';
import Note from '@/components/ui/Note';
import Stamp from '@/components/ui/Stamp';
import Highlight from '@/components/ui/Highlight';
import PencilPath from '@/components/ui/PencilPath';
import ListRow, { StatusPill } from '@/components/ui/ListRow';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import Card, { cardClass } from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';
import SectionTitle from '@/components/ui/SectionTitle';
import { masteryBand, MASTERY_BANDS } from '@/lib/masteryBand';

// Vitest compiles JSX with the classic runtime (see icon.test.ts).
Object.assign(globalThis, { React });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const html = <P,>(C: ComponentType<P>, props: P): string => renderToStaticMarkup(createElement(C as ComponentType<any>, props as any));

describe('icon tones', () => {
  it('read only CSS variables that tokens.css defines', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../../../app/tokens.css'), 'utf8');
    for (const [tone, value] of Object.entries(ICON_TONES)) {
      if (tone === 'none') continue;
      const m = /^var\((--[a-z0-9-]+)\)$/.exec(value);
      expect(m, `${tone}: ${value}`).not.toBeNull();
      expect(css, `${tone} reads ${m![1]}`).toContain(`${m![1]}:`);
    }
  });
});

describe('Glyph', () => {
  it('draws an icon for an icon name and hides an emoji from screen readers', () => {
    expect(isIconName('lock')).toBe(true);
    expect(isIconName('🍕')).toBe(false);
    expect(html(Glyph, { value: 'lock' })).toContain('<svg');
    const emoji = html(Glyph, { value: '🍕' });
    expect(emoji).toContain('aria-hidden="true"');
    expect(emoji).toContain('🍕');
  });
});

describe('MasteryDots', () => {
  it('agrees with masteryBand() at every percentage', () => {
    for (let pct = 0; pct <= 100; pct++) {
      const band = masteryBand(pct);
      const out = html(MasteryDots, { pct, label: false });
      expect(out).toContain(`aria-label="${band.label}: ${MASTERY_DOTS[band.id]} of ${DOT_COUNT}"`);
      expect((out.match(/class="on"/g) || []).length).toBe(MASTERY_DOTS[band.id]);
    }
  });

  it('shows "Not started" with no dots when the topic was never tried', () => {
    const out = html(MasteryDots, { pct: 80, attempted: false });
    expect(out).toContain('Not started');
    expect(out).not.toContain('class="on"');
  });

  it('shades more dots for every higher band', () => {
    const counts = MASTERY_BANDS.map((b) => MASTERY_DOTS[b.id]);
    expect(counts[0]).toBe(0);
    expect(counts[counts.length - 1]).toBe(DOT_COUNT);
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThan(counts[i - 1]);
  });

  it('puts the word in the topic deep colour inside a topic', () => {
    const out = html(MasteryDots, { band: 'strong', topic: 'gr5_fractions' });
    expect(out).toContain('t-parts');
    expect(out).toContain('text-topic-parts-deep');
    expect(out).toContain('Strong');
  });
});

describe('TopicSticker', () => {
  it('uses the topic family colour and the topic icon, decorative by default', () => {
    const out = html(TopicSticker, { topic: 'gr5_equations' });
    // The family scope (t-algebra) gives the face (--t-tint), the edge and the emblem in both looks.
    expect(out).toContain('t-algebra');
    expect(out).toContain('bg-[color:var(--t-tint)]');
    expect(out).toContain('data-family="algebra"');
    expect(out).toContain('aria-hidden="true"');
  });

  it('is announced when given a title', () => {
    const out = html(TopicSticker, { family: 'shape', icon: 'angles', title: 'Angles' });
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="Angles"');
  });
});

describe('Stamp, Note, Highlight', () => {
  it('stamp keeps the words as written (no CSS capitals)', () => {
    const out = html(Stamp, { children: 'Mastered', topic: 'gr5_variation' });
    expect(out).toContain('>Mastered<');
    expect(out).not.toMatch(/uppercase/);
    expect(out).toContain('t-comparing');
  });

  it('note can carry tape, a title and Sparky', () => {
    const out = html(Note, { children: 'Little and often wins.', title: 'Sparky says', tape: true, sparky: 'hello' });
    expect(out).toContain('note tape');
    expect(out).toContain('Sparky says');
    expect(out).toContain('<svg');
  });

  it('highlight picks the blob or the wrapping band, yellow or mint', () => {
    expect(html(Highlight, { children: 'x' })).toContain('class="hl"');
    expect(html(Highlight, { children: 'x', tone: 'mint', wrap: true })).toContain('class="hlw mint"');
  });
});

describe('PencilPath', () => {
  it('draws the done share of the path and animates only with motion allowed', () => {
    const out = html(PencilPath, { d: 'M0 0H100', viewBox: '0 0 100 10', done: 0.4 });
    expect(out).toContain('stroke-dasharray="0.4 2"');
    expect(out).toContain('motion-safe:animate-pencil-draw');
    expect(out).not.toContain('url(#rough)');
  });

  it('puts the pencil filter on only when asked and when it does not move', () => {
    const still = html(PencilPath, { d: 'M0 0H100', viewBox: '0 0 100 10', draw: false, rough: true });
    expect(still).toContain('url(#rough)');
    expect(still).not.toContain('animate-pencil-draw');
    expect(html(PencilPath, { d: 'M0 0H100', viewBox: '0 0 100 10', rough: true })).not.toContain('url(#rough)');
  });
});

describe('restyled shared parts keep their old props working', () => {
  it('ListRow still takes an emoji, and an icon wins over it', () => {
    expect(html(ListRow, { title: 'Fractions', emoji: '🍕', href: '/x' })).toContain('🍕');
    const both = html(ListRow, { title: 'Fractions', emoji: '🍕', icon: 'fractions', href: '/x' });
    expect(both).not.toContain('🍕');
    expect(both).toContain('<svg');
  });

  it('ListRow with a topic starts with its sticker', () => {
    expect(html(ListRow, { title: 'Angles', topic: 'gr5_angles', href: '/x' })).toContain('data-family="shape"');
  });

  it('StatusPill and SectionTitle keep their text', () => {
    expect(html(StatusPill, { label: 'Watched', tone: 'success' })).toContain('>Watched<');
    const st = html(SectionTitle, { children: 'Your topics', link: { label: 'See all', href: '/learn' } });
    expect(st).toContain('<h2');
    expect(st).toContain('See all');
  });

  it('Button: disabled is a real disabled button; loading says please wait', () => {
    expect(html(Button, { children: 'Check', disabled: true })).toMatch(/<button[^>]*disabled/);
    expect(html(Button, { children: 'Check', loading: true })).toContain('Please wait');
    expect(html(Button, { children: 'Carry on', iconEnd: 'arrow-right' })).toContain('<svg');
  });

  it('IconButton takes an icon or the old children, and always has a name', () => {
    expect(html(IconButton, { label: 'Close', icon: 'close' })).toContain('aria-label="Close"');
    expect(html(IconButton, { label: 'Close', children: '✕' })).toContain('✕');
    expect(html(IconButton, { label: 'Pad', icon: 'pencil-pad', pressed: true })).toContain('aria-pressed="true"');
  });

  it('Card: topic sets the family scope and its shadow; tape adds the tape', () => {
    expect(cardClass({ topic: 'gr5_fractions' })).toContain('t-parts');
    expect(cardClass({ tape: true })).toContain('tape');
    expect(cardClass({ tape: 'topic' })).toContain('tape t2');
    expect(html(Card, { children: 'x', pop: true })).toContain('ui-card-pop');
  });

  it('EmptyState keeps its title as an h2', () => {
    expect(html(EmptyState, { title: 'No practice yet' })).toContain('<h2');
    expect(html(EmptyState, { title: 'Nothing saved', icon: 'book' })).toContain('<h2');
  });
});
