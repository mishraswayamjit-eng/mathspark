import { afterEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'fs';
import path from 'path';

// Owner rule (1 Jan 2027): every page a visitor sees before signing in is Notebook and never
// follows a look chosen earlier on the device. The chooser and the Adventure look apply only
// to a signed-in child. Outside the app this is shellLook.test.ts (no cookie read at all);
// this file covers the pages inside the app (src/app/(app)) that come before sign-in:
// /start, /student/login, /auth/*, and a shared report or public profile.

Object.assign(globalThis, { React });

const cookieJar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: () => ({ get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined) }),
}));

let currentPath = '/';
vi.mock('next/navigation', () => ({
  usePathname: () => currentPath,
  useRouter: () => ({ push() {}, replace() {}, prefetch() {} }),
}));

import AppLook from '@/components/shell/AppLook';
import AppShell from '@/components/shell/AppShell';
import { appLook, htmlLookScript, isLookPreviewPath } from '../switch';
import { useLook } from '../LookProvider';
import { NOTEBOOK_DRESS, QUEST_DRESS, useDress } from '../dress';

afterEach(() => {
  vi.unstubAllEnvs();
  cookieJar.clear();
  currentPath = '/';
});

const PRE_LOGIN = ['/start', '/student/login', '/auth/login', '/auth/register', '/auth/forgot-password'];

describe('appLook: the rule', () => {
  it('chooser off: Notebook for everyone', () => {
    for (const following of [true, false]) {
      for (const p of ['/home', '/start', '/dev/ui']) expect(appLook(false, following, 'world', p)).toBe('notebook');
    }
  });

  it('not signed in: Notebook on every page, whatever the device chose', () => {
    for (const p of [...PRE_LOGIN, '/home', '/parent/abc', '/profile/abc', null, undefined]) {
      expect(appLook(true, false, 'world', p)).toBe('notebook');
    }
  });

  it('signed in (or just picked a look): the device look', () => {
    for (const p of ['/home', '/start', '/profile']) {
      expect(appLook(true, true, 'world', p)).toBe('world');
      expect(appLook(true, true, 'notebook', p)).toBe('notebook');
    }
  });

  it('developer pages show the device look without a sign-in; nothing else does', () => {
    expect(isLookPreviewPath('/dev')).toBe(true);
    expect(isLookPreviewPath('/dev/look-story')).toBe(true);
    for (const p of ['/devices', '/developer', '/', '/start', '', null, undefined, '/x/dev/']) {
      expect(isLookPreviewPath(p)).toBe(false);
    }
    expect(appLook(true, false, 'world', '/dev/look-story')).toBe('world');
  });
});

describe('htmlLookScript: what goes onto <html> on a full load', () => {
  // Runs the script against a pretend page and returns what it wrote, if anything.
  const run = (script: string | null, pathname: string): string | null => {
    if (!script) return null;
    let written: string | null = null;
    const document = { documentElement: { setAttribute: (_n: string, v: string) => { written = v; } } };
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    new Function('document', 'location', script)(document, { pathname });
    return written;
  };

  it('device on Notebook: no script (the root layout already says Notebook)', () => {
    expect(htmlLookScript(true, 'notebook')).toBeNull();
    expect(htmlLookScript(false, 'notebook')).toBeNull();
  });

  it('signed in: writes the device look on any page', () => {
    expect(run(htmlLookScript(true, 'world'), '/home')).toBe('world');
  });

  it('not signed in: writes nothing on pre-login pages, only on developer pages', () => {
    for (const p of PRE_LOGIN) expect(run(htmlLookScript(false, 'world'), p)).toBeNull();
    expect(run(htmlLookScript(false, 'world'), '/devices')).toBeNull();
    expect(run(htmlLookScript(false, 'world'), '/dev')).toBe('world');
    expect(run(htmlLookScript(false, 'world'), '/dev/look-story')).toBe('world');
  });
});

describe('AppLook as the server draws it (device chose Adventure)', () => {
  function Probe() {
    const { look, chooserOn } = useLook();
    return createElement('i', { 'data-probe': '' }, `${look}|${chooserOn}`);
  }

  const draw = (signedIn: boolean, pathname: string, inner?: React.ReactNode) => {
    currentPath = pathname;
    return renderToStaticMarkup(createElement(AppLook, { signedIn, children: inner ?? createElement(Probe) }));
  };

  it('signed out, on every pre-login page: Notebook, and nothing writes Adventure onto <html>', () => {
    cookieJar.set('ms_look', 'world');
    for (const p of PRE_LOGIN) {
      const html = draw(false, p);
      expect(html, p).toContain('<i data-probe="">notebook|true</i>');
      expect(html, p).not.toMatch(/<script>document\.documentElement/);
    }
  });

  it('signed out on /start: the app shell itself is drawn in Notebook', () => {
    cookieJar.set('ms_look', 'world');
    const html = draw(false, '/start', createElement(AppShell, { children: 'page' }));
    const shellLook = /<div data-look="([^"]*)"/.exec(html)?.[1];
    expect(shellLook).toBe('notebook');
    expect(html).not.toContain('data-look="world"');
  });

  it('the chooser stays available before sign-in (sign-up ends on "Pick your look")', () => {
    cookieJar.set('ms_look', 'world');
    expect(draw(false, '/start')).toContain('|true</i>');
  });

  it('signed in: the device look, in the shell and on <html>', () => {
    cookieJar.set('ms_look', 'world');
    const html = draw(true, '/home');
    expect(html).toContain('<i data-probe="">world|true</i>');
    expect(html).toContain(`<script>document.documentElement.setAttribute('data-look',"world")</script>`);
  });

  it('signed out on a developer page: the device look (developer previews of both looks)', () => {
    cookieJar.set('ms_look', 'world');
    expect(draw(false, '/dev/look-story')).toContain('<i data-probe="">world|true</i>');
  });

  // Adventure quests (src/lib/look/dress.ts) follow the same rule: the quest dress only for a
  // signed-in child in Adventure, and never with ADVENTURE_QUESTS off.
  function DressProbe() {
    const d = useDress();
    return createElement('b', { 'data-dress': '' }, d === QUEST_DRESS ? 'quest' : d === NOTEBOOK_DRESS ? 'notebook' : 'other');
  }

  it('the quest dress: never before sign-in, only for a signed-in child in Adventure, off with ADVENTURE_QUESTS=off', () => {
    cookieJar.set('ms_look', 'world');
    for (const p of PRE_LOGIN) expect(draw(false, p, createElement(DressProbe)), p).toContain('<b data-dress="">notebook</b>');
    expect(draw(true, '/practice/grade5', createElement(DressProbe))).toContain('<b data-dress="">quest</b>');
    vi.stubEnv('ADVENTURE_QUESTS', 'off');
    expect(draw(true, '/practice/grade5', createElement(DressProbe))).toContain('<b data-dress="">notebook</b>');
    vi.unstubAllEnvs();
    cookieJar.set('ms_look', 'notebook');
    expect(draw(true, '/practice/grade5', createElement(DressProbe))).toContain('<b data-dress="">notebook</b>');
  });

  it('LOOK_CHOOSER off: Notebook and no script, signed in or not', () => {
    vi.stubEnv('LOOK_CHOOSER', 'off');
    cookieJar.set('ms_look', 'world');
    for (const signedIn of [true, false]) {
      const html = draw(signedIn, '/home');
      expect(html).toContain('<i data-probe="">notebook|false</i>');
      expect(html).not.toContain('<script');
    }
  });
});

describe('wiring', () => {
  const code = (rel: string) => readFileSync(path.join(process.cwd(), rel), 'utf8').replace(/\/\/.*$/gm, '');

  it("the app's layout tells AppLook whether a child is signed in, and follows sign-in inside StudentProvider", () => {
    const layout = code('src/app/(app)/layout.tsx');
    expect(layout).toContain('<AppLook signedIn={studentId !== null}>');
    const provider = layout.indexOf('<StudentProvider');
    const follows = layout.indexOf('<LookFollowsChild />');
    expect(provider).toBeGreaterThan(-1);
    expect(follows).toBeGreaterThan(provider);
    expect(layout.indexOf('</StudentProvider>')).toBeGreaterThan(follows);
  });

  it('the pre-login pages never read the look themselves', () => {
    for (const rel of [
      'src/app/(app)/start/page.tsx',
      'src/app/(app)/start/layout.tsx',
      'src/app/(app)/student/login/page.tsx',
      'src/app/(app)/student/login/layout.tsx',
    ]) {
      expect(code(rel), rel).not.toMatch(/\b(?:getLook|hasChosenLook|useLook|LookProvider)\b|look\/server/);
    }
  });
});
