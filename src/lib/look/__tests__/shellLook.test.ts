import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'fs';
import path from 'path';

// With LOOK_CHOOSER off nothing may change for children: <html> carries no data-look
// (look.test.ts checks lookHtmlAttributes and the root layout's <html>), and the app shell's
// own data-look says "notebook" whatever the cookie held. This file covers the shell, and
// that the root layout feeds the switch into both.

Object.assign(globalThis, { React });

// A chrome-free path (the front door): the shell renders no navigation, so no session is needed.
vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ push() {}, replace() {}, prefetch() {} }) }));

import AppShell from '@/components/shell/AppShell';
import { LookProvider, NotebookOnly } from '../LookProvider';

const shell = (initialLook: 'notebook' | 'world', chooserOn: boolean, inner?: React.ReactNode) =>
  renderToStaticMarkup(
    createElement(LookProvider, { initialLook, chooserOn, children: createElement(AppShell, { children: inner ?? 'page' }) }),
  );

const shellLook = (html: string) => /^<div data-look="([^"]*)"/.exec(html)?.[1];

describe('the app shell and LOOK_CHOOSER', () => {
  it('off: the shell says notebook, even when the server read world', () => {
    expect(shellLook(shell('world', false))).toBe('notebook');
    expect(shellLook(shell('notebook', false))).toBe('notebook');
  });

  it('off: no other element in the shell names a look', () => {
    const html = shell('world', false, createElement(NotebookOnly, { children: 'grown-up page' }));
    expect(html.match(/data-look=/g)).toHaveLength(1);
    expect(html).not.toContain('world');
  });

  it('on: the shell carries the look the server chose', () => {
    expect(shellLook(shell('world', true))).toBe('world');
    expect(shellLook(shell('notebook', true))).toBe('notebook');
  });

  it('the root layout reads the switch once and hands it to both <html> and the provider', () => {
    const src = readFileSync(path.join(process.cwd(), 'src/app/layout.tsx'), 'utf8');
    expect(src).toContain('const chooserOn = isLookChooserOn();');
    expect(src).toContain('const look = getLook();');
    expect(src).toContain('<html lang="en" {...lookHtmlAttributes(chooserOn, look)}>');
    expect(src).toContain('<LookProvider initialLook={look} chooserOn={chooserOn} chosen={hasChosenLook()}>');
    // No other way onto <html>: the only data-look in the root layout is the comment.
    expect(src.replace(/\/\/.*$/gm, '')).not.toMatch(/data-look/);
  });
});
