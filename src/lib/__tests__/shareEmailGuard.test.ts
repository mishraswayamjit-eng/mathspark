import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';

vi.mock('@/lib/db', () => import('@/lib/__mocks__/db'));
vi.mock('@/lib/logger', () => ({ logError: vi.fn() }));
const who = vi.fn();
vi.mock('@/lib/studentAuth', () => ({ getAuthenticatedStudentId: () => who() }));
const send = vi.fn();
vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({ emails: { send: (...a: unknown[]) => send(...a) } })),
}));

import { prisma } from '@/lib/__mocks__/db';
import { POST } from '@/app/api/share/email/route';
import { PATCH } from '@/app/api/student/route';
import {
  NEW_PARENT_EMAIL_LINE, SHARED_ENOUGH_TODAY_LINE, SHARE_EMAILS_PER_ADDRESS_PER_DAY,
  emailSafeName, takeShareEmailToAddress,
} from '@/lib/shareEmailGuard';

const UNKIND = /error|failed|wrong|incorrect/i;

// The child's own PIN: changing a parent email already on record needs it
// (PATCH /api/student, src/lib/parentEmail.ts).
const PIN = '2468';
const PIN_HASH = bcrypt.hashSync(PIN, 4);

let n = 0;
let kidId = '';
let address = '';
beforeEach(() => {
  vi.clearAllMocks();
  n += 1;
  kidId = `kid-share-${n}`;
  address = `parent${n}@example.com`;
  who.mockResolvedValue(kidId);
  send.mockResolvedValue({ error: null });
  prisma.student.update.mockResolvedValue({});
  prisma.student.updateMany.mockResolvedValue({ count: 1 });
  // Email is set up: an API key and a sender address (src/lib/mailer.ts).
  vi.stubEnv('RESEND_API_KEY', 'test-key');
  vi.stubEnv('RESEND_FROM_EMAIL', 'MathSpark <hello@owned.example>');
});
afterEach(() => { vi.unstubAllEnvs(); });

function share() {
  return POST(new Request('http://x/api/share/email', {
    method: 'POST',
    body: JSON.stringify({ cardType: 'streak', cardData: {} }),
  }));
}

function student(over: Record<string, unknown> = {}) {
  return { name: 'Asha', parentEmail: address, currentStreak: 4, totalDaysPracticed: 9, parent: null, ...over };
}

describe('the child name in a share email', () => {
  it('keeps an ordinary name as it is', () => {
    expect(emailSafeName('Asha')).toBe('Asha');
    expect(emailSafeName('  Aarav   Sharma ')).toBe('Aarav Sharma');
    expect(emailSafeName("D'Souza-Rao")).toBe("D'Souza-Rao");
    expect(emailSafeName('A. Kumar')).toBe('A. Kumar');
    expect(emailSafeName('आरव')).toBe('आरव');
  });

  it('never lets a name look like a link or an address', () => {
    for (const bad of [
      'Claim prize at evil.example', 'www.x.in', 'bit.ly/abc', 'https://x', 'me@evil.test',
      'evil\u200B.example', 'evil\uFF0Eexample', 'go to evil.\u200Bcom',
    ]) {
      expect(emailSafeName(bad)).toBe('Your child');
    }
    expect(emailSafeName('   ')).toBe('Your child');
  });

  it('puts the name on one line and keeps it short', () => {
    expect(emailSafeName('Asha\r\nBcc: x')).toBe('Asha Bcc: x');
    expect(emailSafeName('A'.repeat(50))).toHaveLength(30);
  });

  it('is cleaned in the subject and escaped in the body of the email sent', async () => {
    prisma.student.findUnique.mockResolvedValue(student({ name: 'Claim prize at evil.example' }));
    expect((await share()).status).toBe(200);
    const sent = send.mock.calls[0][0] as { to: string[]; subject: string; html: string };
    expect(sent.to).toEqual([address]);
    expect(sent.subject).not.toContain('evil');
    expect(sent.html).not.toContain('evil');
    expect(sent.subject).toContain('Your child');

    prisma.student.findUnique.mockResolvedValue(student({ name: '<b>Asha</b>' }));
    await share();
    const second = send.mock.calls[1][0] as { html: string };
    expect(second.html).toContain('&lt;b&gt;Asha&lt;/b&gt;');
    expect(second.html).not.toContain('<b>Asha</b>');
  });
});

describe('share emails per address', () => {
  it(`allows ${SHARE_EMAILS_PER_ADDRESS_PER_DAY} a day to one address, whichever child sends them, case and spaces aside`, () => {
    const day = Date.parse('2026-12-31T06:00:00Z');
    expect(takeShareEmailToAddress('Mum@Example.com', day)).toBe(true);
    expect(takeShareEmailToAddress(' mum@example.com ', day)).toBe(true);
    expect(takeShareEmailToAddress('mum@example.com', day)).toBe(true);
    expect(takeShareEmailToAddress('MUM@example.com', day)).toBe(false);
    // Another address has its own count; midnight in India starts a new day.
    expect(takeShareEmailToAddress('dad@example.com', day)).toBe(true);
    expect(takeShareEmailToAddress('mum@example.com', Date.parse('2026-12-31T18:31:00Z'))).toBe(true);
  });

  it('at the limit the child gets a kind line and nothing is sent', async () => {
    prisma.student.findUnique.mockResolvedValue(student());
    for (let i = 0; i < SHARE_EMAILS_PER_ADDRESS_PER_DAY; i++) {
      who.mockResolvedValue(`${kidId}-sibling-${i}`);
      expect((await share()).status).toBe(200);
    }
    who.mockResolvedValue(`${kidId}-sibling-last`);
    const res = await share();
    expect(res.status).toBe(429);
    const { error } = await res.json() as { error: string };
    expect(error).toBe(SHARED_ENOUGH_TODAY_LINE);
    expect(error).not.toMatch(UNKIND);
    expect(send).toHaveBeenCalledTimes(SHARE_EMAILS_PER_ADDRESS_PER_DAY);
  });

  it('a card that cannot be shared does not use up the day', async () => {
    prisma.student.findUnique.mockResolvedValue(student());
    for (let i = 0; i < 4; i++) {
      await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ cardType: 'badge', cardData: {} }) }));
    }
    expect((await share()).status).toBe(200);
  });
});

function patchEmail(email: string) {
  return PATCH(new Request('http://x/api/student', {
    method: 'PATCH',
    body: JSON.stringify({ parentEmail: email, currentPin: PIN }),
  }));
}

/** The row PATCH reads before a change: this address on record, no parent account. */
function onRecord(parentEmail: string) {
  return { parentEmail, parent: null, pinHash: PIN_HASH };
}

describe('cooling-off after the parent email is changed', () => {
  it('no share email for a day after a change to a new address, with a kind line', async () => {
    prisma.student.findUnique.mockResolvedValueOnce(onRecord('old@example.com'));
    expect((await patchEmail(address)).status).toBe(200);
    prisma.student.findUnique.mockResolvedValue(student());
    const res = await share();
    expect(res.status).toBe(429);
    const { error } = await res.json() as { error: string };
    expect(error).toBe(NEW_PARENT_EMAIL_LINE);
    expect(error).not.toMatch(UNKIND);
    expect(send).not.toHaveBeenCalled();
  });

  it('saving the same address again starts no cooling-off', async () => {
    prisma.student.findUnique.mockResolvedValueOnce(onRecord(address));
    expect((await patchEmail(` ${address.toUpperCase()} `)).status).toBe(200);
    prisma.student.findUnique.mockResolvedValue(student());
    expect((await share()).status).toBe(200);
  });

  it("still sends to the linked parent's proved address", async () => {
    prisma.student.findUnique.mockResolvedValueOnce(onRecord('old@example.com'));
    await patchEmail(address);
    const parent = { email: address.toUpperCase(), emailVerifiedAt: new Date(), deletedAt: null };
    prisma.student.findUnique.mockResolvedValue(student({ parent }));
    expect((await share()).status).toBe(200);
    // Not when the parent never proved it.
    who.mockResolvedValue(kidId);
    prisma.student.findUnique.mockResolvedValue(student({ parent: { ...parent, emailVerifiedAt: null } }));
    expect((await share()).status).toBe(429);
  });

  it('an honest child whose email was not changed shares as before', async () => {
    prisma.student.findUnique.mockResolvedValue(student());
    const res = await share();
    expect(res.status).toBe(200);
    // The address is not repeated to the child's screen.
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ success: true });
    expect(text).not.toContain(address);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
