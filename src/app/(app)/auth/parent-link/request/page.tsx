'use client';

import { useState } from 'react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import { logError } from '@/lib/logger';
import AuthScreen, { textLinkClass } from '../../_parts/AuthScreen';
import Field, { FormMessage } from '../../_parts/Field';
import { forgotPasswordMessage, TRY_AGAIN } from '../../_parts/messages';

// "My child already uses MathSpark": a grown-up types the parent email the
// child signed up with and is sent the one-time parent link. The screen says
// the same thing whether or not that address is known.
export default function RequestParentLinkPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/parent-link/request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) setError(forgotPasswordMessage(res.status));
      else setSent(true);
    } catch (err) {
      logError('[auth/parent-link/request] request', err);
      setError(TRY_AGAIN);
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <AuthScreen
        title="Parent account"
        backHref="/auth/login"
        backLabel="Back to parent sign in"
        icon="mail"
        heading="Check your email"
        line={
          <>
            If a child uses MathSpark with <strong className="text-ink">{email}</strong> as the parent email, a link
            will arrive in the next few minutes. It works once and for three days.
          </>
        }
      >
        <Button full href="/auth/login">Back to sign in</Button>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Parent account"
      backHref="/auth/login"
      backLabel="Back to parent sign in"
      icon="child"
      heading="My child already uses MathSpark"
      line="Type the parent email your child signed up with. We'll email you a link to set up your parent account."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          id="email" name="email" type="email" label="Parent email address" required autoComplete="email"
          inputMode="email" maxLength={254} value={email} onChange={setEmail}
        />
        <FormMessage>{error}</FormMessage>
        <Button type="submit" full loading={loading}>Send me the parent link</Button>
        <p className="text-center">
          <Link href="/auth/login" className={textLinkClass}>Back to sign in</Link>
        </p>
      </form>
    </AuthScreen>
  );
}
