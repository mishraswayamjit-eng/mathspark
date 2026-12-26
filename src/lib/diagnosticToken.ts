/**
 * A short-lived signed list of the questions the onboarding diagnostic has
 * served to one visitor. The diagnostic runs before sign-up (no login), so
 * this token is what lets /api/diagnostic/check grade a question — and reveal
 * its answer — only for questions this visitor was actually shown, never for
 * any question id someone types in (for example one from an open mock test).
 *
 * Signed with NEXTAUTH_SECRET, the secret the student session cookie already
 * uses; a `purpose` claim keeps the two kinds of token apart. Server only.
 */

import { SignJWT, jwtVerify } from 'jose';

const PURPOSE = 'diagnostic';
const EXPIRY = '2h';
/** More than the diagnostic ever serves (5), with room for skips and retries. */
export const MAX_DIAGNOSTIC_IDS = 30;

function getSecret(): Uint8Array {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('NEXTAUTH_SECRET is not set');
  return new TextEncoder().encode(secret);
}

/** Signs the list of served question ids (keeps the newest MAX_DIAGNOSTIC_IDS). */
export async function signDiagnosticToken(ids: string[]): Promise<string> {
  const kept = ids.slice(Math.max(0, ids.length - MAX_DIAGNOSTIC_IDS));
  return new SignJWT({ purpose: PURPOSE, ids: kept })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(EXPIRY)
    .sign(getSecret());
}

/**
 * The served question ids in a token, or an empty list when the token is
 * missing, expired, forged or not a diagnostic token.
 */
export async function readDiagnosticToken(token: string | null | undefined): Promise<string[]> {
  if (!token || typeof token !== 'string' || token.length > 4000) return [];
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (payload.purpose !== PURPOSE || !Array.isArray(payload.ids)) return [];
    const ids: string[] = [];
    const raw = payload.ids as unknown[];
    for (let i = 0; i < raw.length; i++) {
      if (typeof raw[i] === 'string') ids.push(raw[i] as string);
    }
    return ids;
  } catch {
    return [];
  }
}
