import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as React from 'react';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import TopicSticker from '@/components/ui/TopicSticker';
import Stamp from '@/components/ui/Stamp';
import ListRow, { StatusPill } from '@/components/ui/ListRow';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';

// The shared parts' Adventure dress (W1-a): every difference comes from look
// variables, so the parts never name a look, and the Notebook values of those
// variables reproduce what the parts drew before (Notebook must not change).

Object.assign(globalThis, { React });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const html = <P,>(C: ComponentType<P>, props: P): string => renderToStaticMarkup(createElement(C as ComponentType<any>, props as any));

const ROOT = path.resolve(__dirname, '../../../..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design/tokens.json'), 'utf8'));
const globals = fs.readFileSync(path.join(ROOT, 'src/app/globals.css'), 'utf8');

type PerLook = { $value: { notebook: string; world: string } };
const effect = (name: string): PerLook['$value'] => (tokens.effect[name] as PerLook).$value;

describe('look variables for the shared parts', () => {
  it('keep the Notebook drawing exactly', () => {
    expect(effect('tilt').notebook).toBe('1');
    expect(effect('raised').notebook).toBe('0');
    expect(effect('tape').notebook).toBe('block');
    expect(effect('note-fold').notebook).toBe('block');
    expect(effect('note-surface').notebook).toBe('var(--color-hint)');
    expect(effect('note-ink').notebook).toBe('var(--color-hint-ink)');
    expect(effect('note-shape').notebook).toBe('4px 4px 18px 4px');
    expect(effect('stamp-shape').notebook).toBe('8px 10px 7px 11px');
    expect(effect('stamp-pad').notebook).toBe('5px 8px 4px');
    expect(effect('stamp-notch').notebook).toBe('none');
    expect(effect('card-line').notebook).toBe('var(--color-line)');
    expect(effect('card-line-strong').notebook).toBe('var(--color-line-strong)');
    expect(effect('quiet-underline').notebook).toBe('none');
  });

  it('turn the Notebook decoration off in Adventure', () => {
    expect(effect('tilt').world).toBe('0');
    expect(effect('raised').world).toBe('1');
    expect(effect('tape').world).toBe('none');
    expect(effect('note-fold').world).toBe('none');
    expect(effect('card-line').world).toBe('transparent');
    expect(effect('card-line-strong').world).toBe('transparent');
  });

  it('are read by globals.css', () => {
    for (const v of ['--tilt', '--raised', '--tape', '--note-fold', '--note-surface', '--stamp-notch', '--stamp-pad', '--button-glow', '--iconbutton-edge', '--card-line', '--card-line-strong', '--quiet-ink']) {
      expect(globals, v).toContain(`var(${v})`);
    }
  });

  it('switch only through color-mix with a 0 / 1 multiplier', () => {
    const uses = globals.match(/var\(--raised\)[^;]*/g) ?? [];
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u).toMatch(/^var\(--raised\) \* 100%\)/);
  });
});

describe('parts in both looks', () => {
  it('lean only by --tilt', () => {
    const left = html(TopicSticker, { topic: 'gr5_fractions' });
    expect(left).toContain('rotate-[calc(-5deg*var(--tilt))]');
    expect(left).not.toMatch(/-rotate-\[/);
    expect(html(TopicSticker, { topic: 'gr5_fractions', tilt: 'right' })).toContain('rotate-[calc(4deg*var(--tilt))]');
  });

  it('sticker frame: family scope, look shadow, no fixed ink', () => {
    const out = html(TopicSticker, { family: 'number', size: 'sm' });
    expect(out).toContain('t-number');
    expect(out).toContain('ui-sticker-sm');
    expect(out).toContain('ui-emblem');
    expect(out).not.toContain('text-ink');
    expect(html(TopicSticker, { family: 'shape', quiet: true })).toContain('ui-sticker-quiet');
  });

  it('a star stamp is ink on gold as a ribbon', () => {
    const out = html(Stamp, { tone: 'star', children: '+20 XP' });
    expect(out).toContain('--ribbon-fill:var(--color-sparky)');
    expect(out).toContain('--ribbon-ink:var(--color-ink)');
  });

  it('rows and pills draw their outline from the surface width', () => {
    const row = html(ListRow, { title: 'Fractions', href: '/x' });
    expect(row).toContain('border-outline');
    expect(row).toContain('shadow-card');
    expect(html(ListRow, { title: 'Go', href: '/x', pop: true })).toContain('ui-row-pop');
    // A disabled row keeps the dashed "not yet" outline in every look.
    expect(html(ListRow, { title: 'Locked', disabled: true })).toContain('border-2 bg-soft border-dashed');
    const pill = html(StatusPill, { label: 'New', tone: 'action' });
    expect(pill).toContain('border-outline');
    expect(pill).toContain('py-[calc(4px-var(--outline-width))]');
  });

  it('buttons: quiet and on-ink carry no edge room; filled ones take the fill outline', () => {
    expect(html(Button, { variant: 'quiet', children: 'Skip' })).toContain('ui-btn-quiet');
    expect(html(Button, { variant: 'onInk', children: 'New chat' })).toContain('[--button-edge-room:0px]');
    expect(html(Button, { variant: 'reward', children: 'Claim' })).toContain('border-[color:var(--fill-outline)]');
    expect(html(Button, { variant: 'retry', children: 'Again' })).toContain('--btn-edge:var(--color-retry-edge)');
  });

  it('a plain icon button gets the look edge; a raised one keeps room for its edge', () => {
    expect(html(IconButton, { label: 'Close', icon: 'close' })).toContain('ui-iconbtn-plain');
    expect(html(IconButton, { label: 'Replay', icon: 'replay', raised: true })).toContain('pb-[var(--button-edge-room)]');
    expect(html(IconButton, { label: 'Pad', icon: 'pencil-pad', pressed: true })).not.toContain('ui-iconbtn-plain');
  });
});
