'use client';

import { useState } from 'react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import { logError } from '@/lib/logger';
import AuthScreen, { textLinkClass } from '../_parts/AuthScreen';
import Field, { FormMessage } from '../_parts/Field';
import { forgotPasswordMessage, TRY_AGAIN } from '../_parts/messages';

export default function ForgotPasswordPage() {
  const [email,   setEmail]   = useState('');
  const [loading, setLoading] = useState(false);
  const [sent,    setSent]    = useState(false);
  const [error,   setError]   = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method:  'POST',
        headers: { 'content-type': 'application/json' },
        body:    JSON.stringify({ email }),
      });
      if (!res.ok) setError(forgotPasswordMessage(res.status));
      else setSent(true);
    } catch (err) {
      logError('[auth/forgot-password] request', err);
      setError(TRY_AGAIN);
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <AuthScreen
        title="Reset password"
        backHref="/auth/login"
        backLabel="Back to parent sign in"
        icon="mail"
        heading="Check your email"
        line={
          <>
            If there is an account for <strong className="text-ink">{email}</strong>, a reset link will arrive in the next few minutes.
          </>
        }
      >
        <Button full href="/auth/login">Back to sign in</Button>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Reset password"
      backHref="/auth/login"
      backLabel="Back to parent sign in"
      icon="lock"
      heading="Forgot your password?"
      line="We'll email you a link to choose a new one"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          id="email" name="email" type="email" label="Your email address" required autoComplete="email"
          inputMode="email" value={email} onChange={setEmail}
        />
        <FormMessage>{error}</FormMessage>
        <Button type="submit" full loading={loading}>Send reset link</Button>
        <p className="text-center">
          <Link href="/auth/login" className={textLinkClass}>Back to sign in</Link>
        </p>
      </form>
    </AuthScreen>
  );
}
