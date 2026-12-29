'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Button from '@/components/ui/Button';
import LoadingState from '@/components/ui/LoadingState';
import { logError } from '@/lib/logger';
import AuthScreen from '../_parts/AuthScreen';
import Field, { FormMessage } from '../_parts/Field';
import { newPasswordProblem, resetPasswordMessage, TRY_AGAIN } from '../_parts/messages';

function ResetForm() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const token        = searchParams.get('token') ?? '';

  const [password,  setPassword]  = useState('');
  const [confirm,   setConfirm]   = useState('');
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState('');
  const [success,   setSuccess]   = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const problem = newPasswordProblem(password, confirm);
    if (problem) { setError(problem); return; }
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/reset-password', {
        method:  'POST',
        headers: { 'content-type': 'application/json' },
        body:    JSON.stringify({ token, password }),
      });
      if (!res.ok) setError(resetPasswordMessage(res.status));
      else { setSuccess(true); setTimeout(() => router.push('/auth/login'), 2000); }
    } catch (err) {
      logError('[auth/reset-password] request', err);
      setError(TRY_AGAIN);
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <AuthScreen
        title="New password"
        backHref="/auth/login"
        backLabel="Back to parent sign in"
        icon="clock"
        heading="This link has run out"
        line="Reset links only work once and for a short time."
      >
        <Button full href="/auth/forgot-password">Ask for a new link</Button>
      </AuthScreen>
    );
  }

  if (success) {
    return (
      <AuthScreen
        title="New password"
        backHref="/auth/login"
        backLabel="Back to parent sign in"
        icon="check"
        iconTone="success"
        heading="Password updated!"
        line="Taking you to sign in…"
      >
        <Button full href="/auth/login">Sign in now</Button>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="New password"
      backHref="/auth/login"
      backLabel="Back to parent sign in"
      icon="lock"
      heading="Choose a new password"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          id="new-password" type="password" label="New password" required minLength={8} maxLength={128}
          autoComplete="new-password" help="8 or more characters, with a letter and a number."
          value={password} onChange={(v) => { setPassword(v); setError(''); }}
        />
        <Field
          id="confirm-password" type="password" label="Type it again" required maxLength={128}
          autoComplete="new-password" value={confirm} onChange={(v) => { setConfirm(v); setError(''); }}
        />
        <FormMessage>{error}</FormMessage>
        <Button type="submit" full loading={loading}>Update password</Button>
      </form>
    </AuthScreen>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-paper px-4 py-6"><LoadingState rows={3} /></div>}>
      <ResetForm />
    </Suspense>
  );
}
