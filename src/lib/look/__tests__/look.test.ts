import { afterEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// The look switch (src/lib/look/): the cookie, the LOOK_CHOOSER matrix, the
// server readers, the <html> attributes and the client provider's first render.

// Vitest compiles JSX with the classic runtime (see components/ui/__tests__/icon.test.ts).
Object.assign(globalThis, { React });

const cookieJar = new Map<string, string>();
const cookieReads = vi.fn();
vi.mock('next/headers', () => ({
  cookies: () => {
    cookieReads();
    return { get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined) };
  },
}));

import { DEFAULT_LOOK, LOOKS, LOOK_COOKIE, LOOK_COOKIE_MAX_AGE, LOOK_NAMES, isLook, parseLookCookie } from '../looks';
import { isLookChooserOn, lookCookieOptions, lookHtmlAttributes, resolveLook } from '../switch';
import { getLook, hasChosenLook } from '../server';
import { LookProvider, NotebookOnly, lookAnnouncement, useLook } from '../LookProvider';

afterEach(() => {
  vi.unstubAllEnvs();
  cookieJar.clear();
  cookieReads.mockReset();
});

describe('look values', () => {
  it('has two looks, Notebook first and the default, with the names children see', () => {
    expect(LOOKS).toEqual(['notebook', 'world']);
    expect(DEFAULT_LOOK).toBe('notebook');
    expect(LOOK_NAMES).toEqual({ notebook: 'Notebook', world: 'Adventure' });
    expect(LOOK_COOKIE).toBe('ms_look');
    expect(LOOK_COOKIE_MAX_AGE).toBe(31_536_000);
  });

  it('isLook accepts only the two names', () => {
    expect(isLook('notebook')).toBe(true);
    expect(isLook('world')).toBe(true);
    for (const v of ['adventure', 'Notebook', 'WORLD', '', ' world', null, undefined, 1, {}]) {
      expect(isLook(v)).toBe(false);
    }
  });
});

describe('parseLookCookie', () => {
  it('missing: null', () => {
    expect(parseLookCookie(undefined)).toBeNull();
    expect(parseLookCookie(null)).toBeNull();
    expect(parseLookCookie('')).toBeNull();
  });

  it('junk: null', () => {
    for (const v of ['adventure', 'World', 'world ', 'notebook;world', '%77orld', 'dark', '{"look":"world"}']) {
      expect(parseLookCookie(v)).toBeNull();
    }
  });

  it('valid: the look', () => {
    expect(parseLookCookie('notebook')).toBe('notebook');
    expect(parseLookCookie('world')).toBe('world');
  });
});

describe('LOOK_CHOOSER', () => {
  it('is a kill switch: on when unset (no Vercel variable needed)', () => {
    expect(isLookChooserOn({})).toBe(true);
    expect(isLookChooserOn({ LOOK_CHOOSER: undefined })).toBe(true);
  });

  it('is off only for "off", in any case and with spaces', () => {
    for (const v of ['off', 'OFF', ' Off ', 'oFF\n']) {
      expect(isLookChooserOn({ LOOK_CHOOSER: v })).toBe(false);
    }
  });

  it('is on for anything else, the old on-words included', () => {
    for (const v of ['', 'on', 'true', '1', 'yes', 'ON', ' True ', 'maybe', 'of', 'offf']) {
      expect(isLookChooserOn({ LOOK_CHOOSER: v })).toBe(true);
    }
  });

  it('reads process.env by default', () => {
    vi.stubEnv('LOOK_CHOOSER', 'off');
    expect(isLookChooserOn()).toBe(false);
    vi.stubEnv('LOOK_CHOOSER', '');
    expect(isLookChooserOn()).toBe(true);
    vi.unstubAllEnvs();
    const saved = process.env.LOOK_CHOOSER;
    delete process.env.LOOK_CHOOSER;
    try {
      expect(isLookChooserOn()).toBe(true);
    } finally {
      if (saved !== undefined) process.env.LOOK_CHOOSER = saved;
    }
  });
});

describe('resolveLook: the switch off/on matrix', () => {
  const cookies: Array<string | undefined> = [undefined, '', 'junk', 'notebook', 'world'];

  it('off: always Notebook, whatever the cookie', () => {
    for (const c of cookies) expect(resolveLook(false, c)).toBe('notebook');
  });

  it('on: the cookie when valid, else Notebook', () => {
    expect(resolveLook(true, undefined)).toBe('notebook');
    expect(resolveLook(true, '')).toBe('notebook');
    expect(resolveLook(true, 'junk')).toBe('notebook');
    expect(resolveLook(true, 'notebook')).toBe('notebook');
    expect(resolveLook(true, 'world')).toBe('world');
  });
});

describe('getLook and hasChosenLook (server)', () => {
  it('off: Notebook and not chosen, and the cookie is never read (static pages stay static)', () => {
    vi.stubEnv('LOOK_CHOOSER', 'off');
    cookieJar.set('ms_look', 'world');
    expect(getLook()).toBe('notebook');
    expect(hasChosenLook()).toBe(false);
    expect(cookieReads).not.toHaveBeenCalled();
  });

  it('on, no cookie: Notebook, not chosen', () => {
    vi.stubEnv('LOOK_CHOOSER', 'on');
    expect(getLook()).toBe('notebook');
    expect(hasChosenLook()).toBe(false);
  });

  it('switch unset (the default, on), no cookie: Notebook, not chosen; a cookie is then honoured', () => {
    vi.stubEnv('LOOK_CHOOSER', '');
    expect(getLook()).toBe('notebook');
    expect(hasChosenLook()).toBe(false);
    cookieJar.set('ms_look', 'world');
    expect(getLook()).toBe('world');
    expect(hasChosenLook()).toBe(true);
  });

  it('on, junk cookie: Notebook, not chosen', () => {
    vi.stubEnv('LOOK_CHOOSER', 'on');
    cookieJar.set('ms_look', 'purple');
    expect(getLook()).toBe('notebook');
    expect(hasChosenLook()).toBe(false);
  });

  it('on, valid cookie: that look, chosen (Notebook counts as a choice too)', () => {
    vi.stubEnv('LOOK_CHOOSER', 'on');
    cookieJar.set('ms_look', 'world');
    expect(getLook()).toBe('world');
    expect(hasChosenLook()).toBe(true);
    cookieJar.set('ms_look', 'notebook');
    expect(getLook()).toBe('notebook');
    expect(hasChosenLook()).toBe(true);
  });
});

describe('the <html> element', () => {
  const htmlTag = (attrs: Record<string, string | undefined>) =>
    renderToStaticMarkup(createElement('html', { lang: 'en', ...attrs })).replace('</html>', '');

  it('with LOOK_CHOOSER off it is exactly today\'s <html lang="en">, whatever the look', () => {
    expect(lookHtmlAttributes(false, 'notebook')).toEqual({});
    expect(lookHtmlAttributes(false, 'world')).toEqual({});
    expect(htmlTag(lookHtmlAttributes(false, 'world'))).toBe('<html lang="en">');
  });

  it('with it on, data-look always names the look', () => {
    expect(htmlTag(lookHtmlAttributes(true, 'notebook'))).toBe('<html lang="en" data-look="notebook">');
    expect(htmlTag(lookHtmlAttributes(true, 'world'))).toBe('<html lang="en" data-look="world">');
  });

  it('the root layout spreads lookHtmlAttributes (the default look: it never reads the cookie) onto <html>', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const src = fs.readFileSync(path.resolve(__dirname, '../../../app/layout.tsx'), 'utf8');
    expect(src).toContain('<html lang="en" {...lookHtmlAttributes(chooserOn, DEFAULT_LOOK)} suppressHydrationWarning>');
  });
});

describe('cookie flags', () => {
  it('not HttpOnly (the page writes it at pick time), SameSite=Lax, path /, one year; Secure only in production', () => {
    expect(lookCookieOptions('production')).toEqual({
      httpOnly: false, sameSite: 'lax', secure: true, path: '/', maxAge: 31_536_000,
    });
    expect(lookCookieOptions('development').secure).toBe(false);
    expect(lookCookieOptions('test').secure).toBe(false);
  });
});

describe('LookProvider and NotebookOnly (first render, as the server draws it)', () => {
  function Probe({ tag }: { tag: string }) {
    const { look, chooserOn, forced } = useLook();
    return createElement('i', { 'data-probe': tag }, `${look}|${chooserOn}|${forced}`);
  }

  const render = (initialLook: 'notebook' | 'world', chooserOn: boolean) =>
    renderToStaticMarkup(
      createElement(LookProvider, {
        initialLook,
        chooserOn,
        children: [
          createElement(Probe, { key: 'o', tag: 'outer' }),
          createElement(NotebookOnly, { key: 'i', children: createElement(Probe, { tag: 'inner' }) }),
        ],
      }),
    );

  it('outside any provider: Notebook, chooser off', () => {
    expect(renderToStaticMarkup(createElement(Probe, { tag: 'x' }))).toBe('<i data-probe="x">notebook|false|false</i>');
  });

  it('off: Notebook everywhere, no wrapper, no live region (markup exactly as before)', () => {
    expect(render('world', false)).toBe(
      '<i data-probe="outer">notebook|false|false</i><i data-probe="inner">notebook|false|false</i>',
    );
  });

  it('on: the server look outside, Notebook inside NotebookOnly, plus a polite live region', () => {
    expect(render('world', true)).toBe(
      '<i data-probe="outer">world|true|false</i>' +
        '<div data-look="notebook" class="contents"><i data-probe="inner">notebook|true|true</i></div>' +
        '<div role="status" aria-live="polite" class="sr-only"></div>',
    );
  });

  it('announces the change with the child-facing name', () => {
    expect(lookAnnouncement('world')).toBe('Your look is now Adventure.');
    expect(lookAnnouncement('notebook')).toBe('Your look is now Notebook.');
  });
});
