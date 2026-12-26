import { describe, it, expect, beforeAll } from 'vitest';
import { SignJWT } from 'jose';
import { signDiagnosticToken, readDiagnosticToken, MAX_DIAGNOSTIC_IDS } from '../diagnosticToken';

beforeAll(() => {
  if (!process.env.NEXTAUTH_SECRET) process.env.NEXTAUTH_SECRET = 'test-only-secret-for-diagnostic-token';
});

describe('diagnostic token', () => {
  it('round-trips the served question ids', async () => {
    const token = await signDiagnosticToken(['Q1', 'Q2']);
    expect(await readDiagnosticToken(token)).toEqual(['Q1', 'Q2']);
  });

  it('keeps only the newest ids', async () => {
    const ids: string[] = [];
    for (let i = 0; i < MAX_DIAGNOSTIC_IDS + 5; i++) ids.push(`Q${i}`);
    const read = await readDiagnosticToken(await signDiagnosticToken(ids));
    expect(read.length).toBe(MAX_DIAGNOSTIC_IDS);
    expect(read[read.length - 1]).toBe(`Q${MAX_DIAGNOSTIC_IDS + 4}`);
  });

  it('gives nothing for a missing, tampered or other kind of token', async () => {
    expect(await readDiagnosticToken(null)).toEqual([]);
    expect(await readDiagnosticToken('')).toEqual([]);
    const token = await signDiagnosticToken(['Q1']);
    const parts = token.split('.');
    const forgedPayload = Buffer.from(JSON.stringify({ purpose: 'diagnostic', ids: ['MOCK_Q'] })).toString('base64url');
    expect(await readDiagnosticToken(`${parts[0]}.${forgedPayload}.${parts[2]}`)).toEqual([]);
    // A token signed with the same secret but for another purpose (e.g. the session cookie).
    const other = await new SignJWT({ studentId: 's1', ids: ['Q1'] })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(process.env.NEXTAUTH_SECRET as string));
    expect(await readDiagnosticToken(other)).toEqual([]);
  });
});
