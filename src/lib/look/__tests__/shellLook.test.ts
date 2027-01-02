import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';

// With LOOK_CHOOSER off nothing may change for children: <html> carries no data-look
// (look.test.ts checks lookHtmlAttributes and the root layout's <html>), and the app shell's
// own data-look says "notebook" whatever the cookie held. This file covers the shell, and
// where the switch and the cookie are read (root layout: switch only; app layout: both).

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

  // Owner decision (31 Dec 2026): pages outside the app are always Notebook and never read
  // the look cookie (so the front door can be prerendered). The child's look is read in the
  // app's layout only (src/components/shell/AppLook.tsx).
  const code = (rel: string) => readFileSync(path.join(process.cwd(), rel), 'utf8').replace(/\/\/.*$/gm, '');

  it('the root layout reads only the switch, never the cookie, and puts its default on <html>', () => {
    const src = code('src/app/layout.tsx');
    expect(src).toContain('const chooserOn = isLookChooserOn();');
    expect(src).toContain('<html lang="en" {...lookHtmlAttributes(chooserOn, DEFAULT_LOOK)} suppressHydrationWarning>');
    expect(src).not.toMatch(/\b(?:getLook|hasChosenLook|LookProvider|cookies|headers)\b/);
    expect(src).not.toMatch(/look\/server/);
    // No other way onto <html>.
    expect(src).not.toMatch(/data-look/);
  });

  // Owner rule (1 Jan 2027): inside the app too, the device's look is drawn only for a
  // signed-in child (preLoginLook.test.ts covers the pre-login pages).
  it("the app's layout reads the device's look and hands it, with who is signed in, to the provider and to <html>", () => {
    const look = code('src/components/shell/AppLook.tsx');
    expect(look).toContain('const chooserOn = isLookChooserOn();');
    expect(look).toContain('const deviceLook = getLook();');
    expect(look).toContain('const script = chooserOn ? htmlLookScript(signedIn, deviceLook) : null;');
    expect(look).toContain(
      '<LookProvider initialLook={deviceLook} chooserOn={chooserOn} chosen={hasChosenLook()} signedIn={signedIn}>',
    );
    expect(look).toContain('{script ? <script dangerouslySetInnerHTML={{ __html: script }} /> : null}');
    // ADVENTURE_QUESTS is read here, on the server, and handed to the dress registry (src/lib/look/dress.ts).
    expect(look).toContain('<QuestsSetting on={isAdventureQuestsOn()}>{children}</QuestsSetting>');
    expect(code('src/app/(app)/layout.tsx')).toContain('<AppLook signedIn={studentId !== null}>');
  });

  it('no page or layout outside the app reads the look cookie', () => {
    const appDir = path.join(process.cwd(), 'src/app');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) {
          if (dir === appDir && (name === '(app)' || name === 'api')) continue;
          walk(full);
        } else if (/\.tsx?$/.test(name)) files.push(full);
      }
    };
    walk(appDir);
    expect(files.length).toBeGreaterThan(3);
    for (const f of files) {
      const src = readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '');
      expect(src, f).not.toMatch(/look\/server|\bgetLook\b|\bhasChosenLook\b|AppLook/);
    }
  });
});
