'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Button from '@/components/ui/Button';
import { logError } from '@/lib/logger';
import { unlockAfterSignIn } from '@/lib/parent/grownUpLock';
import AuthScreen, { textLinkClass } from '../_parts/AuthScreen';
import Field, { FormMessage } from '../_parts/Field';
import { registerMessage, registerNextStep, TRY_AGAIN } from '../_parts/messages';

export default function RegisterPage() {
  const router = useRouter();
  const [form,    setForm]    = useState({ name: '', email: '', password: '', phone: '' });
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  // Set once the account is made while email can be sent: the parent confirms
  // the email from the link before signing in (registerNextStep).
  const [done,    setDone]    = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/register', {
        method:  'POST',
        headers: { 'content-type': 'application/json' },
        body:    JSON.stringify(form),
      });

      if (!res.ok) {
        // The server's own wording stays out of the page.
        setError(registerMessage(res.status));
        setLoading(false);
        return;
      }

      const next = registerNextStep(await res.json().catch(() => ({})));
      if (!next.signIn) {
        setDone(next.message);
        setLoading(false);
        return;
      }

      // Email is not set up (stop-gap): sign straight in, as before.
      const result = await signIn('credentials', {
        email:    form.email,
        password: form.password,
        redirect: false,
      });
      if (result?.ok) {
        // A fresh sign-in counts as unlocked: the grown-up area opens without asking again.
        await unlockAfterSignIn(form.password);
        router.push('/parent/dashboard');
      } else router.push('/auth/login');
    } catch (err) {
      logError('[auth/register] create account', err);
      setError(TRY_AGAIN);
      setLoading(false);
    }
  }

  function field(k: keyof typeof form) {
    return (value: string) => setForm((f) => ({ ...f, [k]: value }));
  }

  if (done) {
    return (
      <AuthScreen
        title="Parent account"
        backHref="/auth/login"
        backLabel="Back to parent sign in"
        icon="mail"
        heading="Check your email"
        line={done}
      >
        <Button full href="/auth/login">Go to sign in</Button>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Parent account"
      backHref="/auth/login"
      backLabel="Back to parent sign in"
      icon="sparkle"
      heading="Create your account"
      line="Follow your child's maths progress"
      below={
        <p className="text-center text-label text-ink-muted">
          Already have an account?{' '}
          <Link href="/auth/login" className={textLinkClass}>Sign in</Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field id="parent-name" label="Your name" required autoComplete="name" value={form.name} onChange={field('name')} />
        <Field
          id="email" name="email" type="email" label="Email address" required autoComplete="username"
          inputMode="email" value={form.email} onChange={field('email')}
        />
        <Field
          id="new-password" name="password" type="password" label="Password" required minLength={8} maxLength={128}
          autoComplete="new-password" help="8 or more characters, with a letter and a number."
          value={form.password} onChange={field('password')}
        />
        <Field
          id="phone" type="tel" label="Phone number (optional)" autoComplete="tel" inputMode="tel"
          value={form.phone} onChange={field('phone')}
        />
        <FormMessage>{error}</FormMessage>
        <Button type="submit" full loading={loading}>Create account</Button>
      </form>
    </AuthScreen>
  );
}
