import { test as base, request as apiRequest, type BrowserContext, type Page } from '@playwright/test';
import { SignJWT } from 'jose';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { DEFAULT_STUDENT, type TestStudent } from './test-students';

const COOKIE_NAME = 'mathspark_student_token';

/** Mint a JWT identical to src/lib/studentAuth.ts createStudentToken(). */
async function mintToken(studentId: string): Promise<string> {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('NEXTAUTH_SECRET env var required for E2E tests');
  const key = new TextEncoder().encode(secret);
  return new SignJWT({ studentId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(key);
}

/**
 * Lessons and the tutor speak through the browser's system voice. Tests never
 * need the sound, so every page gets a silent speechSynthesis.speak().
 */
function silenceVoice(): void {
  try {
    const synth = window.speechSynthesis;
    if (synth) {
      synth.cancel();
      synth.speak = () => {};
    }
  } catch {
    /* no speech synthesis in this browser */
  }
}

// ─── Local sign-in (no NEXTAUTH_SECRET on the machine) ─────────────────────
//
// On a developer machine the JWT secret is not in the shell, so a token cannot
// be minted. With E2E_LOCAL_SIGNUP=1 the fixture signs up one child per test
// profile through the real API (POST /api/students, then POST
// /api/student/session) against the development database, and signs in as
// that child instead. Needed: E2E_LOCAL_PIN (a 4-digit PIN for these test
// children) and E2E_LOCAL_STUDENTS (a JSON file, outside the repo, that keeps
// the created ids so later runs reuse them; sign-up is limited to 5 per 10
// minutes). Tokens are held in memory only, never written to disk. CI sets
// NEXTAUTH_SECRET and never takes this path.

const LOCAL_BASE = 'http://localhost:3000';
const localTokens = new Map<string, { id: string; token: string }>();

function readLocalIds(file: string): Record<string, string> {
  if (!existsSync(file)) return {};
  return JSON.parse(readFileSync(file, 'utf-8')) as Record<string, string>;
}

async function localSignIn(student: TestStudent): Promise<{ id: string; token: string }> {
  const cached = localTokens.get(student.id);
  if (cached) return cached;
  const pin = process.env.E2E_LOCAL_PIN;
  const file = process.env.E2E_LOCAL_STUDENTS;
  if (!pin || !/^\d{4}$/.test(pin) || !file) {
    throw new Error('E2E_LOCAL_SIGNUP needs E2E_LOCAL_PIN (4 digits) and E2E_LOCAL_STUDENTS (a file path)');
  }
  const ctx = await apiRequest.newContext({ baseURL: LOCAL_BASE });
  try {
    const ids = readLocalIds(file);
    let id = ids[student.id];
    if (!id) {
      const res = await ctx.post('/api/students', {
        data: {
          name: student.name,
          grade: student.grade,
          pin,
          parentEmail: `e2e-local-${student.id.replace(/[^a-z0-9]/gi, '')}@example.com`,
        },
      });
      if (!res.ok()) throw new Error(`local sign-up failed: ${res.status()} ${await res.text()}`);
      id = ((await res.json()) as { id: string }).id;
      writeFileSync(file, JSON.stringify({ ...ids, [student.id]: id }, null, 2));
    }
    const session = await ctx.post('/api/student/session', { data: { studentId: id, pin } });
    if (!session.ok()) throw new Error(`local sign-in failed: ${session.status()}`);
    const token = (await ctx.storageState()).cookies.find((c) => c.name === COOKIE_NAME)?.value;
    if (!token) throw new Error('local sign-in set no cookie');
    const signedIn = { id, token };
    localTokens.set(student.id, signedIn);
    return signedIn;
  } finally {
    await ctx.dispose();
  }
}

/** Inject auth cookie + localStorage for a test student. */
async function authenticateContext(
  context: BrowserContext,
  profile: TestStudent,
): Promise<void> {
  let student = profile;
  let token: string;
  if (!process.env.NEXTAUTH_SECRET && process.env.E2E_LOCAL_SIGNUP === '1') {
    const local = await localSignIn(profile);
    student = { ...profile, id: local.id };
    token = local.token;
  } else {
    token = await mintToken(student.id);
  }

  // Set the httpOnly cookie the API routes read
  await context.addCookies([
    {
      name: COOKIE_NAME,
      value: token,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);

  // Set localStorage values the client pages read.
  // We do this via an init script that runs before every page load.
  await context.addInitScript(
    ({ id, name, grade, tier }: TestStudent) => {
      localStorage.setItem('mathspark_student_id', id);
      localStorage.setItem('mathspark_student_name', name);
      localStorage.setItem('mathspark_student_grade', String(grade));
      localStorage.setItem('mathspark_subscription_tier', String(tier));
    },
    student,
  );
}

// ─── Custom fixtures ────────────────────────────────────────────────────────

type AuthFixtures = {
  /** Student profile used for this test. Override via test.use(). */
  studentProfile: TestStudent;
  /** A Page already authenticated as `studentProfile`. */
  authenticatedPage: Page;
};

export const test = base.extend<AuthFixtures>({
  studentProfile: [DEFAULT_STUDENT, { option: true }],

  // The built-in page (signed-out tests), with the voice silenced.
  page: async ({ page }, use) => {
    await page.addInitScript(silenceVoice);
    await use(page);
  },

  authenticatedPage: async ({ browser, studentProfile }, use) => {
    const context = await browser.newContext();
    await context.addInitScript(silenceVoice);
    await authenticateContext(context, studentProfile);
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
});

export { expect } from '@playwright/test';

/**
 * For signed-out tests. Import these instead of '@playwright/test' so the
 * voice is silenced there too.
 */
export { test as publicTest };
export { expect as publicExpect } from '@playwright/test';
