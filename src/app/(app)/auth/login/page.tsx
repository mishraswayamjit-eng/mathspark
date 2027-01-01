'use client';

import { useState, Suspense } from 'react';
import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import LoadingState from '@/components/ui/LoadingState';
import { logError } from '@/lib/logger';
import { unlockAfterSignIn } from '@/lib/parent/grownUpLock';
import AuthScreen, { textLinkClass } from '../_parts/AuthScreen';
import Field, { FormMessage } from '../_parts/Field';
import { isSignInFault, parentSignInMessage, TRY_AGAIN } from '../_parts/messages';

/**
 * Only same-site paths are allowed after sign-in: "/..." but not "//host" or
 * anything with a backslash (browsers treat "/\host" like "//host") or a control
 * character (URL parsing drops tabs and newlines, so "/\t/host" becomes "//host").
 */
function safeCallbackUrl(raw: string | null): string {
  const fallback = '/parent/dashboard';
  if (!raw || raw.charAt(0) !== '/' || raw.charAt(1) === '/' || raw.indexOf('\\') !== -1) {
    return fallback;
  }
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return fallback;
  }
  return raw;
}

function LoginForm() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl  = safeCallbackUrl(searchParams.get('callbackUrl'));
  // From the "confirm your email" link emailed at sign-up. Signing in with it
  // (and the right password) marks the email as confirmed.
  const verifyToken  = searchParams.get('verify') ?? '';

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await signIn('credentials', {
        email:    email.toLowerCase().trim(),
        password,
        ...(verifyToken && { verifyToken }),
        redirect: false,
      });

      if (result?.ok) {
        // A fresh sign-in counts as unlocked: the grown-up area opens without asking again.
        await unlockAfterSignIn(password);
        router.push(callbackUrl);
        return;
      }
      // The technical reason stays in the log; the parent sees a plain message.
      if (isSignInFault(result?.error)) logError('[auth/login] sign-in could not run', result?.error);
      setError(parentSignInMessage(result?.error));
    } catch (err) {
      logError('[auth/login] sign-in request', err);
      setError(TRY_AGAIN);
    }
    setLoading(false);
  }

  return (
    <AuthScreen
      title="Parent sign in"
      backHref="/"
      backLabel="Back to the front page"
      icon="parent"
      heading="Welcome back"
      line={verifyToken ? 'Sign in to confirm your email' : 'Sign in to see how your child is doing'}
      below={
        <>
          <p className="text-center text-label text-ink-muted">
            New here?{' '}
            <Link href="/auth/register" className={textLinkClass}>Create a parent account</Link>
          </p>
          <p className="text-center text-label text-ink-muted">
            <Link href="/auth/parent-link/request" className={textLinkClass}>My child already uses MathSpark</Link>
          </p>
          <Card>
            <p className="text-label text-ink-muted text-center mb-3">Is your child signing in?</p>
            <Button variant="secondary" full href="/student/login">I&apos;m a student</Button>
          </Card>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          id="email" name="email" type="email" label="Email address" required autoComplete="username"
          inputMode="email" value={email} onChange={setEmail}
        />
        <Field
          id="password" name="password" type="password" label="Password" required autoComplete="current-password"
          value={password} onChange={setPassword}
        />
        <FormMessage>{error}</FormMessage>
        <Button type="submit" full loading={loading}>Sign in</Button>
        <p className="text-center">
          <Link href="/auth/forgot-password" className={textLinkClass}>Forgot your password?</Link>
        </p>
      </form>
    </AuthScreen>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-paper px-4 py-6"><LoadingState rows={3} /></div>}>
      <LoginForm />
    </Suspense>
  );
}
