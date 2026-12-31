import { afterEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Keeping the look on this device at the moment of the pick (src/lib/look/keep.ts),
// so a reload, a new page or a closed tab straight after a pick cannot lose it.

Object.assign(globalThis, { React });

import {
  LOOK_UNSAVED_KEY,
  createLookKeeper,
  lookCookieText,
  saveResultFor,
  sendLookSave,
  unsavedLook,
  type LookDevice,
  type LookSaveResult,
} from '../keep';
import { resolveLook } from '../switch';
import { LookProvider, useLook, type LookContextValue } from '../LookProvider';
import type { Look } from '../looks';

/** A pretend browser: a cookie jar that reads Set-Cookie-style text the way a browser would, and storage. */
function fakeDevice({ cookie, unsaved, secure = false, noStorage = false }: {
  cookie?: string; unsaved?: string; secure?: boolean; noStorage?: boolean;
} = {}) {
  const jar = new Map<string, string>();
  if (cookie !== undefined) jar.set('ms_look', cookie);
  const store = new Map<string, string>();
  if (unsaved !== undefined) store.set(LOOK_UNSAVED_KEY, unsaved);
  const writes: string[] = [];
  const device: LookDevice = {
    writeCookie(text) {
      writes.push(text);
      const [pair, ...attrs] = text.split('; ');
      const [name, value] = pair.split('=');
      if (attrs.includes('Max-Age=0')) jar.delete(name);
      else jar.set(name, value);
    },
    secure,
    storage: noStorage
      ? null
      : {
          getItem: (k) => store.get(k) ?? null,
          setItem: (k, v) => void store.set(k, v),
          removeItem: (k) => void store.delete(k),
        },
  };
  /** What the server draws on the next request (getLook() with LOOK_CHOOSER on). */
  const nextPageLook = () => resolveLook(true, jar.get('ms_look'));
  return { device, jar, store, writes, nextPageLook };
}

/** A save the test answers by hand, in any order. */
function manualSend() {
  const calls: Array<{ look: Look; answer: (r: LookSaveResult) => void }> = [];
  const send = (look: Look) => new Promise<LookSaveResult>((resolve) => calls.push({ look, answer: resolve }));
  return { send, calls };
}

describe('lookCookieText', () => {
  it('the same cookie the server sets: one year, whole site, Lax; Secure on https', () => {
    expect(lookCookieText('world', false)).toBe('ms_look=world; Max-Age=31536000; Path=/; SameSite=Lax');
    expect(lookCookieText('notebook', true)).toBe('ms_look=notebook; Max-Age=31536000; Path=/; SameSite=Lax; Secure');
  });

  it('null deletes it', () => {
    expect(lookCookieText(null, false)).toBe('ms_look=; Max-Age=0; Path=/; SameSite=Lax');
  });
});

describe('the race: pick, then reload at once', () => {
  it('the next page is drawn in the picked look although the save has not answered', () => {
    const d = fakeDevice({ cookie: 'notebook' });
    const { send, calls } = manualSend();
    const keeper = createLookKeeper({ device: d.device, send, kept: 'notebook' });
    void keeper.pick('world'); // not awaited: the child reloads straight away
    expect(calls).toHaveLength(1); // the save is on its way
    expect(d.nextPageLook()).toBe('world');
    expect(d.store.get(LOOK_UNSAVED_KEY)).toBe('world');
  });

  it('a first pick at sign-up (no cookie yet) holds too', () => {
    const d = fakeDevice();
    const keeper = createLookKeeper({ device: d.device, send: () => new Promise(() => {}), kept: null });
    void keeper.pick('world');
    expect(d.nextPageLook()).toBe('world');
  });

  it('with storage blocked the cookie still holds the pick', () => {
    const d = fakeDevice({ noStorage: true });
    const keeper = createLookKeeper({ device: d.device, send: () => new Promise(() => {}), kept: null });
    void keeper.pick('world');
    expect(d.nextPageLook()).toBe('world');
  });
});

describe('how the save ends', () => {
  it('kept: ok, and the "not saved yet" note is cleared', async () => {
    const d = fakeDevice();
    const keeper = createLookKeeper({ device: d.device, send: async () => 'kept', kept: null });
    expect(await keeper.pick('world')).toEqual({ ok: true, latest: true, back: null });
    expect(d.store.has(LOOK_UNSAVED_KEY)).toBe(false);
    expect(d.nextPageLook()).toBe('world');
  });

  it('offline: ok (the child is told nothing), the pick stays and the note waits for the next load', async () => {
    const d = fakeDevice({ cookie: 'notebook' });
    const keeper = createLookKeeper({ device: d.device, send: async () => 'offline', kept: 'notebook' });
    expect(await keeper.pick('world')).toEqual({ ok: true, latest: true, back: null });
    expect(d.nextPageLook()).toBe('world');
    expect(d.store.get(LOOK_UNSAVED_KEY)).toBe('world');
  });

  it('refused: the look goes back, in the cookie too, and the note is cleared', async () => {
    const d = fakeDevice({ cookie: 'notebook' });
    const keeper = createLookKeeper({ device: d.device, send: async () => 'refused', kept: 'notebook' });
    expect(await keeper.pick('world')).toEqual({ ok: false, latest: true, back: 'notebook' });
    expect(d.jar.get('ms_look')).toBe('notebook');
    expect(d.store.has(LOOK_UNSAVED_KEY)).toBe(false);
  });

  it('refused first pick: back to nothing chosen (cookie deleted)', async () => {
    const d = fakeDevice();
    const keeper = createLookKeeper({ device: d.device, send: async () => 'refused', kept: null });
    expect(await keeper.pick('world')).toEqual({ ok: false, latest: true, back: null });
    expect(d.jar.has('ms_look')).toBe(false);
  });

  it('two saves answered out of order: the newest pick stays in the cookie', async () => {
    const d = fakeDevice({ cookie: 'notebook' });
    const { send, calls } = manualSend();
    const keeper = createLookKeeper({ device: d.device, send, kept: 'notebook' });
    const first = keeper.pick('world');
    const second = keeper.pick('notebook');
    calls[1].answer('kept');
    expect(await second).toEqual({ ok: true, latest: true, back: null });
    // The late answer for "world" arrives: in a browser its Set-Cookie lands now.
    d.jar.set('ms_look', 'world');
    calls[0].answer('kept');
    expect((await first).latest).toBe(false);
    expect(d.nextPageLook()).toBe('notebook');
  });

  it('an older pick refused after a newer one changes nothing', async () => {
    const d = fakeDevice({ cookie: 'notebook' });
    const { send, calls } = manualSend();
    const keeper = createLookKeeper({ device: d.device, send, kept: 'notebook' });
    const first = keeper.pick('world');
    void keeper.pick('notebook');
    void keeper.pick('world');
    calls[0].answer('refused');
    expect(await first).toEqual({ ok: false, latest: false, back: null });
    expect(d.nextPageLook()).toBe('world');
  });
});

describe('the quiet retry on the next load', () => {
  it('re-sends a save that never got its answer, then clears the note', async () => {
    const d = fakeDevice({ cookie: 'world', unsaved: 'world' });
    const send = vi.fn(async (): Promise<LookSaveResult> => 'kept');
    await createLookKeeper({ device: d.device, send, kept: 'world' }).resendUnsaved();
    expect(send).toHaveBeenCalledWith('world');
    expect(d.store.has(LOOK_UNSAVED_KEY)).toBe(false);
  });

  it('re-sends once per page load, however often it is asked', async () => {
    const d = fakeDevice({ cookie: 'world', unsaved: 'world' });
    const send = vi.fn(async (): Promise<LookSaveResult> => 'offline');
    const keeper = createLookKeeper({ device: d.device, send, kept: 'world' });
    await keeper.resendUnsaved();
    await keeper.resendUnsaved();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('still offline: the note stays for next time', async () => {
    const d = fakeDevice({ cookie: 'world', unsaved: 'world' });
    await createLookKeeper({ device: d.device, send: async () => 'offline', kept: 'world' }).resendUnsaved();
    expect(d.store.get(LOOK_UNSAVED_KEY)).toBe('world');
  });

  it('nothing waiting: nothing is sent', async () => {
    const d = fakeDevice({ cookie: 'world' });
    const send = vi.fn(async (): Promise<LookSaveResult> => 'kept');
    await createLookKeeper({ device: d.device, send, kept: 'world' }).resendUnsaved();
    expect(send).not.toHaveBeenCalled();
  });

  it('a note that disagrees with the cookie (or with no cookie) is dropped, not sent: the cookie is the truth', async () => {
    for (const [cookie, kept] of [['notebook', 'notebook'], [undefined, null]] as const) {
      const d = fakeDevice({ cookie, unsaved: 'world' });
      const send = vi.fn(async (): Promise<LookSaveResult> => 'kept');
      await createLookKeeper({ device: d.device, send, kept }).resendUnsaved();
      expect(send).not.toHaveBeenCalled();
      expect(d.store.has(LOOK_UNSAVED_KEY)).toBe(false);
    }
  });

  it('an unknown value in the note is ignored', async () => {
    for (const junk of ['adventure', 'World', '', 'world ']) {
      const d = fakeDevice({ cookie: 'world', unsaved: junk });
      expect(unsavedLook(d.device)).toBeNull();
      const send = vi.fn(async (): Promise<LookSaveResult> => 'kept');
      await createLookKeeper({ device: d.device, send, kept: 'world' }).resendUnsaved();
      expect(send).not.toHaveBeenCalled();
    }
  });

  it('a pick made while the retry is in flight wins over the retry\'s late answer', async () => {
    const d = fakeDevice({ cookie: 'world', unsaved: 'world' });
    const { send, calls } = manualSend();
    const keeper = createLookKeeper({ device: d.device, send, kept: 'world' });
    const retry = keeper.resendUnsaved();
    void keeper.pick('notebook');
    d.jar.set('ms_look', 'world'); // the retry's Set-Cookie
    calls[0].answer('kept');
    await retry;
    expect(d.nextPageLook()).toBe('notebook');
    expect(d.store.get(LOOK_UNSAVED_KEY)).toBe('notebook');
  });
});

describe('sendLookSave', () => {
  it('posts the look with keepalive, so it survives navigation and tab close', async () => {
    const fetchImpl = vi.fn(async () => new Response('{}', { status: 200 }));
    expect(await sendLookSave('world', fetchImpl as unknown as typeof fetch)).toBe('kept');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/look');
    expect(init.method).toBe('POST');
    expect(init.keepalive).toBe(true);
    expect(JSON.parse(String(init.body))).toEqual({ look: 'world' });
  });

  it('no network: offline, never throws', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await sendLookSave('world', fetchImpl as unknown as typeof fetch)).toBe('offline');
  });

  it('reads replies: 2xx kept; 4xx and 503 (switched off) refused; other 5xx retried later', () => {
    expect(saveResultFor(200)).toBe('kept');
    for (const s of [400, 429, 503]) expect(saveResultFor(s)).toBe('refused');
    for (const s of [500, 502, 504]) expect(saveResultFor(s)).toBe('offline');
  });
});

describe('LookProvider.setLook writes nothing when it must not', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function captureSetLook(chooserOn: boolean): LookContextValue['setLook'] {
    let captured: LookContextValue['setLook'] | null = null;
    function Probe() {
      captured = useLook().setLook;
      return null;
    }
    renderToStaticMarkup(createElement(LookProvider, { initialLook: 'notebook', chooserOn, children: createElement(Probe) }));
    if (!captured) throw new Error('no setLook');
    return captured;
  }

  function spyBrowser() {
    const cookieWrites: string[] = [];
    const fetchSpy = vi.fn(async () => new Response('{}', { status: 200 }));
    const setItem = vi.fn();
    vi.stubGlobal('document', {
      set cookie(v: string) {
        cookieWrites.push(v);
      },
      documentElement: { setAttribute: vi.fn() },
    });
    vi.stubGlobal('window', {
      location: { protocol: 'http:' },
      localStorage: { getItem: () => null, setItem, removeItem: vi.fn() },
      matchMedia: () => ({ matches: true }),
    });
    vi.stubGlobal('fetch', fetchSpy);
    return { cookieWrites, fetchSpy, setItem };
  }

  it('LOOK_CHOOSER off: false, no cookie, no storage, no request', async () => {
    const setLook = captureSetLook(false);
    const b = spyBrowser();
    expect(await setLook('world')).toBe(false);
    expect(b.cookieWrites).toEqual([]);
    expect(b.setItem).not.toHaveBeenCalled();
    expect(b.fetchSpy).not.toHaveBeenCalled();
  });

  it('LOOK_CHOOSER on, a name that is not a look: false, nothing written or sent', async () => {
    const setLook = captureSetLook(true);
    const b = spyBrowser();
    for (const junk of ['adventure', 'World', '']) {
      expect(await setLook(junk as Look)).toBe(false);
    }
    expect(b.cookieWrites).toEqual([]);
    expect(b.setItem).not.toHaveBeenCalled();
    expect(b.fetchSpy).not.toHaveBeenCalled();
  });
});
