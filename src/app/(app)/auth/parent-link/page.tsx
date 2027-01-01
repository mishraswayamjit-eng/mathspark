'use client';

import { useEffect, useState, Suspense } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Button from '@/components/ui/Button';
import LoadingState from '@/components/ui/LoadingState';
import { logError } from '@/lib/logger';
import { unlockAfterSignIn } from '@/lib/parent/grownUpLock';
import { joinNames } from '@/lib/parentLink/decide';
import AuthScreen from '../_parts/AuthScreen';
import Field, { FormMessage } from '../_parts/Field';
import { newPasswordProblem, parentLinkMessage, TRY_AGAIN } from '../_parts/messages';

type LinkState = 'loading' | 'invalid' | 'closed' | 'create' | 'sign_in' | 'ready' | 'done' | 'trouble';

const HEADER = { title: 'Parent account', backHref: '/auth/login', backLabel: 'Back to parent sign in' };

function ParentLink() {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';

  const [state, setState] = useState<LinkState>('loading');
  const [childNames, setChildNames] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) { setState('invalid'); return; }
    let live = true;
    fetch('/api/auth/parent-link/check', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        if (!live) return;
        if (!res.ok) { setState('trouble'); return; }
        const data: { state?: LinkState; childNames?: string[] } = await res.json();
        setChildNames(Array.isArray(data.childNames) ? data.childNames : []);
        setState(data.state ?? 'invalid');
      })
      .catch((err) => {
        logError('[auth/parent-link] check', err);
        if (live) setState('trouble');
      });
    return () => { live = false; };
  }, [token]);

  const who = joinNames(childNames);

  async function complete(body: { token: string; password?: string; name?: string }) {
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/auth/parent-link/complete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status === 401) { setState('sign_in'); return; }
      if (!res.ok) { setError(parentLinkMessage(res.status)); return; }
      const data: { created?: boolean; email?: string } = await res.json();
      if (data.created && data.email && body.password) {
        // Sign the new parent straight in. If that does not work they can still
        // sign in by hand: the account exists.
        const result = await signIn('credentials', { email: data.email, password: body.password, redirect: false });
        if (result?.ok) {
          // A fresh sign-in counts as unlocked: the grown-up area opens without asking again.
          await unlockAfterSignIn(body.password);
          router.push('/parent/dashboard');
          return;
        }
      }
      setState('done');
    } catch (err) {
      logError('[auth/parent-link] complete', err);
      setError(TRY_AGAIN);
    } finally {
      setSaving(false);
    }
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const problem = newPasswordProblem(password, confirm);
    if (problem) { setError(problem); return; }
    void complete({ token, password, name: name.trim() || undefined });
  }

  if (state === 'loading') {
    return <div className="min-h-screen bg-paper px-4 py-6"><LoadingState rows={3} /></div>;
  }

  if (state === 'trouble') {
    return (
      <AuthScreen {...HEADER} icon="replay" heading="We couldn't open this just now" line="Please try again in a little while.">
        <Button full onClick={() => window.location.reload()}>Try again</Button>
      </AuthScreen>
    );
  }

  if (state === 'invalid' || state === 'closed') {
    return (
      <AuthScreen
        {...HEADER}
        icon="clock"
        heading="This link has run out"
        line="Parent links work once and for three days. We can send you a new one."
      >
        <Button full href="/auth/parent-link/request">Send me a new link</Button>
      </AuthScreen>
    );
  }

  if (state === 'done') {
    return (
      <AuthScreen {...HEADER} icon="check" iconTone="success" heading="All set" line={`You can now see how ${who} is doing.`}>
        <Button full href="/parent/dashboard">Go to my dashboard</Button>
      </AuthScreen>
    );
  }

  if (state === 'sign_in') {
    const back = `/auth/parent-link?token=${encodeURIComponent(token)}`;
    return (
      <AuthScreen
        {...HEADER}
        icon="parent"
        heading="You already have a parent account"
        line={`Sign in to add ${who} to it. If you have forgotten the password, you can reset it from the sign-in page and then open this link again.`}
      >
        <Button full href={`/auth/login?callbackUrl=${encodeURIComponent(back)}`}>Sign in</Button>
      </AuthScreen>
    );
  }

  if (state === 'ready') {
    return (
      <AuthScreen {...HEADER} icon="child" heading={`Add ${who} to your account?`} line="You'll see their progress on your dashboard.">
        <div className="space-y-4">
          <FormMessage>{error}</FormMessage>
          <Button full loading={saving} onClick={() => void complete({ token })}>Yes, add {who}</Button>
        </div>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      {...HEADER}
      icon="sparkle"
      heading="Set up your parent account"
      line={`Choose a password to see how ${who} is doing.`}
    >
      <form onSubmit={handleCreate} className="space-y-4">
        <Field
          id="parent-name" label="Your name (optional)" autoComplete="name" maxLength={100}
          value={name} onChange={setName}
        />
        <Field
          id="new-password" type="password" label="Choose a password" required minLength={8} maxLength={128}
          autoComplete="new-password" help="8 or more characters, with a letter and a number."
          value={password} onChange={(v) => { setPassword(v); setError(''); }}
        />
        <Field
          id="confirm-password" type="password" label="Type it again" required maxLength={128}
          autoComplete="new-password" value={confirm} onChange={(v) => { setConfirm(v); setError(''); }}
        />
        <FormMessage>{error}</FormMessage>
        <Button type="submit" full loading={saving}>Create my parent account</Button>
      </form>
    </AuthScreen>
  );
}

export default function ParentLinkPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-paper px-4 py-6"><LoadingState rows={3} /></div>}>
      <ParentLink />
    </Suspense>
  );
}
