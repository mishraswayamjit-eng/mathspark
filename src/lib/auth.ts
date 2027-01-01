import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { logError } from '@/lib/logger';
import { checkRateLimit, isRateLimited, recordRateLimitHit, clientIpFromForwardedFor } from '@/lib/rateLimit';
import { emailTokenMatches, parentEmailProofRequired, passwordFingerprint, recheckParentToken } from '@/lib/parentAccount';
import { EMAIL_NOT_VERIFIED } from '@/app/(app)/auth/_parts/messages';

/**
 * Lazy getter for NEXTAUTH_SECRET — read at request time, not module init.
 * This avoids the module-load order issue where env vars from .env aren't
 * yet attached on Vercel cold start. Throws so NextAuth surfaces a
 * "Configuration" error rather than silently signing with `undefined`.
 */
function getNextAuthSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error('NEXTAUTH_SECRET is not set — configure it in your Vercel env vars.');
  }
  return secret;
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email:    { label: 'Email',    type: 'email'    },
        password: { label: 'Password', type: 'password' },
        // From the "confirm your email" link (/auth/login?verify=...). Optional.
        verifyToken: { label: 'Confirm link', type: 'hidden' },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;
        // bcrypt hashes at most 72 bytes; anything this long is not a real password
        // and only costs CPU.
        if (credentials.password.length > 1024) return null;

        // Rate limits. A parent session can open every child of that parent without
        // their PINs, so password guessing must be throttled.
        //   - per IP, every try:            20 per 15 min
        //   - per email + IP, failures:      5 per 15 min (the strict one)
        //   - per email, failures (backstop): 30 per hour, so many IPs together
        //     cannot keep guessing, while one stranger alone (5 per 15-min window,
        //     at most 25 in any hour) cannot lock the real parent out.
        // Tripped limits return null, which the login page shows as a failed sign-in.
        const email = credentials.email.toLowerCase().trim();
        const ip = clientIpFromForwardedFor(req?.headers?.['x-forwarded-for']);
        const emailIpKey = `parent-login-fail:${email}:${ip}`;
        const emailKey = `parent-login-fail:${email}`;
        if (!checkRateLimit(`parent-login:${ip}`, 20, 15 * 60_000)) return null;
        if (isRateLimited(emailIpKey, 5) || isRateLimited(emailKey, 30)) return null;
        const recordFailure = () => {
          recordRateLimitHit(emailIpKey, 15 * 60_000);
          recordRateLimitHit(emailKey, 60 * 60_000);
        };

        let signedIn: { id: string; email: string; name: string; pwv: string } | null = null;
        try {
          const parent = await prisma.parent.findUnique({
            where: { email },
          });
          // Treat soft-deleted accounts as if they don't exist so a deleted
          // user cannot resurrect their session by re-entering credentials.
          if (!parent || parent.deletedAt) {
            recordFailure();
            return null;
          }

          const valid = await bcrypt.compare(credentials.password, parent.passwordHash);
          if (!valid) {
            recordFailure();
            return null;
          }

          // The email must be proven before the account opens anything: anyone
          // can type any address at /auth/register. Proof is the confirm link
          // emailed at sign-up (it brings `verifyToken` here, with the password),
          // a password reset or the parent link. Only someone who knows the
          // password learns that the email is unproven.
          // Stop-gap: only while email can be sent (parentEmailProofRequired).
          // Without email an unproven parent signs in as before, and the
          // address is NOT marked as proven.
          let proven = Boolean(parent.emailVerifiedAt);
          if (!proven && emailTokenMatches(parent, credentials.verifyToken, new Date())) {
            await prisma.parent.update({
              where: { id: parent.id },
              data:  { emailVerifiedAt: new Date(), resetToken: null, resetTokenExpiry: null },
            });
            proven = true;
          }
          if (proven || !parentEmailProofRequired()) {
            signedIn = { id: parent.id, email: parent.email, name: parent.name, pwv: passwordFingerprint(parent.passwordHash) };
          }
        } catch (err) {
          logError('[authorize] DB error:', err);
          // Re-throw so NextAuth surfaces a Configuration error rather than
          // silently returning "Incorrect email or password"
          throw err;
        }
        // Right password, email not proven yet (and proof is required): the login page explains what to do.
        if (!signedIn) throw new Error(EMAIL_NOT_VERIFIED);
        return signedIn;
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge:   7 * 24 * 60 * 60, // 7 days for parents
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // `pwv` comes from authorize above.
        const pwv = (user as { pwv?: unknown }).pwv;
        return { ...token, id: user.id, pwv: typeof pwv === 'string' ? pwv : undefined, checkedAt: Date.now() };
      }
      // Ends the session when the account was closed, its password changed since
      // sign-in or (while email proof is required) its email is unproven.
      // Checked at most every 5 minutes.
      return recheckParentToken(token, Date.now());
    },
    async session({ session, token }) {
      if (token) session.user.id = token.id as string;
      return session;
    },
  },
  pages: {
    signIn: '/auth/login',
    error:  '/auth/login',
  },
  // Lazy getter ensures we read the env var at request time, not module init time.
  get secret() {
    return getNextAuthSecret();
  },
};
