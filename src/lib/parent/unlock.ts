// The parent lock, server side: a short-lived signed cookie that says "this
// parent typed their password in the last PARENT_UNLOCK_MINUTES on this device".
// Words, codes and the why: src/lib/parent/grownUpLock.ts.
//
//   - Signed with NEXTAUTH_SECRET (the secret the child cookie and NextAuth
//     already use), HS256, with its own audience and `purpose`, so neither a
//     child session token nor any other token of ours can pass for it, and it
//     cannot pass for them (it has no studentId).
//   - Bound to one parent (`sub`) and an expiry (`exp`): the cookie of parent A
//     does nothing for parent B on the same device.
//   - httpOnly, SameSite=strict, Secure in production, path "/", 15 minutes.
//   - Set by POST /api/parent/unlock (password checked there). Cleared by
//     DELETE /api/parent/unlock (parent sign-out) and whenever a child session
//     starts or ends on the device (POST and DELETE /api/student/session), so
//     handing the device to a child always locks the grown-up area.
//
// Server only (next/headers).

import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { GROWN_UPS_LOCKED_LINE, PARENT_LOCKED_CODE, PARENT_UNLOCK_MINUTES } from './grownUpLock';

export const PARENT_UNLOCK_COOKIE = 'mathspark_parent_unlock';
export const PARENT_UNLOCK_SECONDS = PARENT_UNLOCK_MINUTES * 60;

const AUDIENCE = 'mathspark:parent-unlock';
const PURPOSE = 'parent-unlock';

function getSecret(): Uint8Array {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('NEXTAUTH_SECRET is not set');
  return new TextEncoder().encode(secret);
}

/** A signed token that opens the grown-up area for `parentId` for PARENT_UNLOCK_SECONDS. */
export async function createParentUnlockToken(parentId: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ purpose: PURPOSE })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(parentId)
    .setAudience(AUDIENCE)
    .setIssuedAt(now)
    .setExpirationTime(now + PARENT_UNLOCK_SECONDS)
    .sign(getSecret());
}

/** True only for a token of ours, for this parent, not expired and not changed. */
export async function verifyParentUnlockToken(token: string | null | undefined, parentId: string): Promise<boolean> {
  if (!token || typeof token !== 'string' || token.length > 2000 || !parentId) return false;
  try {
    const { payload } = await jwtVerify(token, getSecret(), { audience: AUDIENCE, algorithms: ['HS256'] });
    return payload.purpose === PURPOSE && payload.sub === parentId && typeof payload.exp === 'number';
  } catch {
    return false;
  }
}

/** True when this request carries a valid unlock cookie for `parentId`. */
export async function isParentUnlocked(parentId: string): Promise<boolean> {
  return verifyParentUnlockToken(cookies().get(PARENT_UNLOCK_COOKIE)?.value, parentId);
}

/** The 403 a locked request gets; the client shows the "Grown-ups only" dialog for it. */
export function parentLockedResponse(): NextResponse {
  return NextResponse.json(
    { error: GROWN_UPS_LOCKED_LINE, code: PARENT_LOCKED_CODE },
    { status: 403, headers: { 'Cache-Control': 'private, no-store' } },
  );
}

/**
 * For a route only an unlocked parent may use: null when unlocked, else the 403
 * to return. Call it after the parent session check.
 */
export async function requireParentUnlock(parentId: string): Promise<NextResponse | null> {
  return (await isParentUnlocked(parentId)) ? null : parentLockedResponse();
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge,
  };
}

export function setParentUnlockCookie(res: NextResponse, token: string): void {
  res.cookies.set(PARENT_UNLOCK_COOKIE, token, cookieOptions(PARENT_UNLOCK_SECONDS));
}

export function clearParentUnlockCookie(res: NextResponse): void {
  res.cookies.set(PARENT_UNLOCK_COOKIE, '', cookieOptions(0));
}
