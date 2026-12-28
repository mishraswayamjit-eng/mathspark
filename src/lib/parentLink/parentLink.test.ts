import { describe, expect, it } from 'vitest';
import {
  childrenToLink, decideLink, inviteState, joinNames, normaliseEmail, shouldSendLink,
  LINK_TTL_MS, MAX_LINKS_PER_WINDOW, type LinkChild,
} from './decide';
import { hashLinkToken, linkExpiry, looksLikeLinkToken, newLinkToken } from './token';
import { buildParentLinkEmail } from './email';
import { parseExamGoal } from './examGoal';

const NOW = new Date('2026-12-28T10:00:00Z');
const live = { expiresAt: new Date(NOW.getTime() + 60_000), usedAt: null };

describe('parent link token', () => {
  it('is 32 random bytes in hex, and only its SHA-256 is kept', () => {
    const a = newLinkToken();
    const b = newLinkToken();
    expect(a.raw).toMatch(/^[0-9a-f]{64}$/);
    expect(a.raw).not.toBe(b.raw);
    expect(a.hash).toBe(hashLinkToken(a.raw));
    expect(a.hash).not.toBe(a.raw);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('refuses anything that is not token-shaped', () => {
    expect(looksLikeLinkToken(newLinkToken().raw)).toBe(true);
    expect(looksLikeLinkToken('')).toBe(false);
    expect(looksLikeLinkToken('abc')).toBe(false);
    expect(looksLikeLinkToken('G'.repeat(64))).toBe(false);
    expect(looksLikeLinkToken('a'.repeat(65))).toBe(false);
    expect(looksLikeLinkToken(null)).toBe(false);
    expect(looksLikeLinkToken(12345)).toBe(false);
  });

  it('expires three days after it was made', () => {
    expect(linkExpiry(NOW).getTime() - NOW.getTime()).toBe(LINK_TTL_MS);
    expect(LINK_TTL_MS).toBe(3 * 24 * 60 * 60 * 1000);
  });

  it('knows a missing, used and expired link from a good one', () => {
    expect(inviteState(null, NOW)).toBe('missing');
    expect(inviteState(live, NOW)).toBe('ok');
    expect(inviteState({ ...live, usedAt: NOW }, NOW)).toBe('used');
    expect(inviteState({ expiresAt: new Date(NOW.getTime() - 1), usedAt: null }, NOW)).toBe('expired');
    // The very moment it expires counts as expired.
    expect(inviteState({ expiresAt: NOW, usedAt: null }, NOW)).toBe('expired');
  });
});

describe('what the link may do', () => {
  it('makes a new parent account when no account has the email', () => {
    expect(decideLink({ invite: live, now: NOW, parent: null, sessionParentId: null })).toEqual({ action: 'create' });
  });

  it('never sets a password on an account that already exists: sign in first', () => {
    const parent = { id: 'p1', deletedAt: null };
    expect(decideLink({ invite: live, now: NOW, parent, sessionParentId: null })).toEqual({ action: 'sign_in' });
  });

  it('does not accept being signed in as a different parent', () => {
    const parent = { id: 'p1', deletedAt: null };
    expect(decideLink({ invite: live, now: NOW, parent, sessionParentId: 'p2' })).toEqual({ action: 'sign_in' });
  });

  it('links the children once the existing parent is signed in', () => {
    const parent = { id: 'p1', deletedAt: null };
    expect(decideLink({ invite: live, now: NOW, parent, sessionParentId: 'p1' })).toEqual({ action: 'link', parentId: 'p1' });
  });

  it('does nothing for a closed account', () => {
    const parent = { id: 'p1', deletedAt: NOW };
    expect(decideLink({ invite: live, now: NOW, parent, sessionParentId: 'p1' })).toEqual({ action: 'closed' });
  });

  it('refuses a used, expired or unknown link whatever else is true', () => {
    const parent = { id: 'p1', deletedAt: null };
    const used = { ...live, usedAt: NOW };
    const old = { expiresAt: new Date(NOW.getTime() - 1), usedAt: null };
    for (const invite of [null, used, old]) {
      expect(decideLink({ invite, now: NOW, parent: null, sessionParentId: null }).action).toBe('invalid');
      expect(decideLink({ invite, now: NOW, parent, sessionParentId: 'p1' }).action).toBe('invalid');
    }
  });
});

describe('which children are linked', () => {
  const child = (over: Partial<LinkChild>): LinkChild => ({
    id: 'c', name: 'Aanya', parentEmail: 'mum@example.com', parentId: null, deletedAt: null, ...over,
  });

  it('links a child with the same parent email and no parent yet', () => {
    expect(childrenToLink([child({ id: 'c1' })], 'mum@example.com').map((c) => c.id)).toEqual(['c1']);
  });

  it('ignores case and spaces in the stored email', () => {
    expect(childrenToLink([child({ parentEmail: ' Mum@Example.com ' })], 'mum@example.com')).toHaveLength(1);
  });

  it('never moves a child that already has a parent', () => {
    expect(childrenToLink([child({ parentId: 'someone-else' })], 'mum@example.com')).toEqual([]);
  });

  it('never links a child whose parent email is different', () => {
    expect(childrenToLink([child({ parentEmail: 'dad@example.com' })], 'mum@example.com')).toEqual([]);
    expect(childrenToLink([child({ parentEmail: null })], 'mum@example.com')).toEqual([]);
  });

  it('leaves out removed children, and links nothing for a bad email', () => {
    expect(childrenToLink([child({ deletedAt: NOW })], 'mum@example.com')).toEqual([]);
    expect(childrenToLink([child({ parentEmail: '' })], '')).toEqual([]);
  });

  it('links every sibling that is waiting, and only those', () => {
    const list = [
      child({ id: 'a' }), child({ id: 'b', parentId: 'p9' }), child({ id: 'c', parentEmail: 'x@y.in' }), child({ id: 'd' }),
    ];
    expect(childrenToLink(list, 'MUM@example.com').map((c) => c.id)).toEqual(['a', 'd']);
  });
});

describe('sending the link', () => {
  it('is sent only when a child is waiting, and at most a few times a day', () => {
    expect(shouldSendLink({ waitingChildren: 1, linksSentInWindow: 0 })).toBe(true);
    expect(shouldSendLink({ waitingChildren: 0, linksSentInWindow: 0 })).toBe(false);
    expect(shouldSendLink({ waitingChildren: 2, linksSentInWindow: MAX_LINKS_PER_WINDOW - 1 })).toBe(true);
    expect(shouldSendLink({ waitingChildren: 2, linksSentInWindow: MAX_LINKS_PER_WINDOW })).toBe(false);
  });

  it('normalises emails and rejects what is not one', () => {
    expect(normaliseEmail('  Mum@Example.COM ')).toBe('mum@example.com');
    expect(normaliseEmail('not an email')).toBe('');
    expect(normaliseEmail('a@b')).toBe('');
    expect(normaliseEmail(undefined)).toBe('');
    expect(normaliseEmail(`${'a'.repeat(250)}@example.com`)).toBe('');
  });

  it('joins names the way a person would', () => {
    expect(joinNames([])).toBe('your child');
    expect(joinNames(['Aanya'])).toBe('Aanya');
    expect(joinNames(['Aanya', 'Kabir'])).toBe('Aanya and Kabir');
    expect(joinNames(['Aanya', 'Kabir', 'Meera'])).toBe('Aanya, Kabir and Meera');
  });

  it('writes an email with the link, the first name, and nothing unescaped', () => {
    const { subject, html } = buildParentLinkEmail({
      childNames: ['<b>Aanya</b>'], link: 'https://example.com/auth/parent-link?token=abc',
    });
    expect(subject).toContain('Aanya');
    expect(html).toContain('https://example.com/auth/parent-link?token=abc');
    expect(html).not.toContain('<b>Aanya</b>');
    expect(html).toContain('&lt;b&gt;Aanya&lt;/b&gt;');
    // The same words whether or not an account exists.
    expect(html).toContain('If you already have a parent account, the link will ask you to sign in.');
  });
});

describe('exam goal a parent sets', () => {
  it('accepts a date and a score, or neither', () => {
    const r = parseExamGoal({ examDate: '2027-02-14', targetScore: 32 }, NOW);
    expect(r).toEqual({ ok: true, examDate: new Date('2027-02-14T00:00:00Z'), targetScore: 32 });
    expect(parseExamGoal({ examDate: '', targetScore: null }, NOW)).toEqual({ ok: true, examDate: null, targetScore: null });
    expect(parseExamGoal({}, NOW)).toEqual({ ok: true, examDate: null, targetScore: null });
  });

  it('rejects dates that are not real, in the past or far away', () => {
    expect(parseExamGoal({ examDate: '2027-02-31' }, NOW).ok).toBe(false);
    expect(parseExamGoal({ examDate: '14/02/2027' }, NOW).ok).toBe(false);
    expect(parseExamGoal({ examDate: '2026-01-01' }, NOW).ok).toBe(false);
    expect(parseExamGoal({ examDate: '2036-01-01' }, NOW).ok).toBe(false);
    // Today is fine.
    expect(parseExamGoal({ examDate: '2026-12-28' }, NOW).ok).toBe(true);
  });

  it('rejects scores outside 1 to 40 or not whole', () => {
    for (const bad of [0, 41, -3, 12.5, Number.NaN]) {
      expect(parseExamGoal({ targetScore: bad }, NOW).ok).toBe(false);
    }
    expect(parseExamGoal({ targetScore: 40 }, NOW).ok).toBe(true);
    expect(parseExamGoal({ targetScore: 1 }, NOW).ok).toBe(true);
  });
});
