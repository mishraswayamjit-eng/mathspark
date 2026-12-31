import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// POST /api/look: sets the ms_look cookie; refuses when LOOK_CHOOSER is off; validates
// the body; rate limited per IP. Each test uses its own IP so the in-memory limiter
// does not carry over between tests.

import { POST } from '@/app/api/look/route';

let ipCounter = 0;
let ip = '';

function call(body: unknown, opts: { raw?: string; ip?: string } = {}) {
  return POST(
    new Request('http://localhost/api/look', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': opts.ip ?? ip },
      body: opts.raw !== undefined ? opts.raw : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  ipCounter += 1;
  ip = `10.0.0.${ipCounter}`;
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('POST /api/look with LOOK_CHOOSER off', () => {
  it('refuses kindly (503) and sets no cookie, when off (any case)', async () => {
    for (const v of ['off', 'OFF', ' off ']) {
      vi.stubEnv('LOOK_CHOOSER', v);
      const res = await call({ look: 'world' });
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: 'Choosing a look is not available yet.' });
      expect(res.headers.get('set-cookie')).toBeNull();
    }
  });
});

describe('POST /api/look with LOOK_CHOOSER on', () => {
  beforeEach(() => {
    vi.stubEnv('LOOK_CHOOSER', 'on');
  });

  it('valid: sets the cookie with the right flags (development: not Secure)', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const res = await call({ look: 'world' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ look: 'world' });
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/^ms_look=world;/);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).toMatch(/Max-Age=31536000/);
    // Not HttpOnly: the page writes the same cookie at pick time (src/lib/look/keep.ts).
    expect(cookie).not.toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).not.toMatch(/Secure/i);
  });

  it('valid in production: the cookie is Secure', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const res = await call({ look: 'notebook' });
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie') ?? '').toMatch(/^ms_look=notebook;.*Secure/i);
  });

  it('is on with the switch unset or empty (the default): keeps the look', async () => {
    for (const v of [undefined, '']) {
      if (v === undefined) vi.unstubAllEnvs();
      else vi.stubEnv('LOOK_CHOOSER', v);
      const saved = process.env.LOOK_CHOOSER;
      if (v === undefined) delete process.env.LOOK_CHOOSER;
      try {
        const res = await call({ look: 'world' });
        expect(res.status).toBe(200);
        expect(res.headers.get('set-cookie') ?? '').toMatch(/^ms_look=world;/);
      } finally {
        if (v === undefined && saved !== undefined) process.env.LOOK_CHOOSER = saved;
      }
    }
  });

  it('needs no sign-in (the chooser comes before the account at sign-up)', async () => {
    const res = await call({ look: 'notebook' });
    expect(res.status).toBe(200);
  });

  it('invalid body: 400 and no cookie', async () => {
    const bad: Array<{ body?: unknown; raw?: string }> = [
      { body: {} },
      { body: { look: 7 } },
      { body: { look: 'adventure' } },
      { body: { look: 'World' } },
      { body: { look: '' } },
      { body: ['world'] },
      { body: null },
      { raw: 'not json' },
      { raw: '' },
    ];
    for (const b of bad) {
      const res = await call(b.body, { raw: b.raw });
      expect(res.status, JSON.stringify(b)).toBe(400);
      expect(res.headers.get('set-cookie')).toBeNull();
    }
  });

  it('rate limit: 20 a minute per IP, then 429 without a cookie; another IP is unaffected', async () => {
    for (let i = 0; i < 20; i++) {
      expect((await call({ look: i % 2 ? 'world' : 'notebook' })).status).toBe(200);
    }
    const limited = await call({ look: 'world' });
    expect(limited.status).toBe(429);
    expect(limited.headers.get('set-cookie')).toBeNull();
    expect((await call({ look: 'world' }, { ip: '10.9.9.9' })).status).toBe(200);
  });
});
