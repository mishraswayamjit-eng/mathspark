'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { logError } from '@/lib/logger';
import { displayName } from '@/lib/displayName';
import AuthScreen, { textLinkClass } from '../../auth/_parts/AuthScreen';
import Field, { FormMessage, PinField } from '../../auth/_parts/Field';
import { lookupMessage, studentSessionMessage, TRY_AGAIN } from '../../auth/_parts/messages';

interface Child {
  id:   string;
  name: string;
}

export default function StudentLoginPage() {
  const router = useRouter();
  const [email,    setEmail]    = useState('');
  const [children, setChildren] = useState<Child[] | null>(null);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [pinChild, setPinChild] = useState<Child | null>(null);
  const [pin,      setPin]      = useState('');

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res  = await fetch(`/api/student/lookup?email=${encodeURIComponent(email.trim().toLowerCase())}`);
      const data: { children?: Child[] } | null = await res.json().catch(() => null);
      const found = !!data && Array.isArray(data.children) && data.children.length > 0;
      const message = lookupMessage(res.status, found);

      if (message || !data || !data.children) setError(message ?? TRY_AGAIN);
      else setChildren(data.children);
    } catch (err) {
      logError('[student/login] lookup', err);
      setError(TRY_AGAIN);
    } finally {
      setLoading(false);
    }
  }

  async function selectChild(child: Child, pinValue?: string) {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/student/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ studentId: child.id, ...(pinValue ? { pin: pinValue } : {}) }),
      });
      const data: { requiresPin?: boolean; requiresPinSetup?: boolean; grade?: number } | null =
        await res.json().catch(() => null);

      if (!res.ok) {
        // If PIN is required, show PIN input
        if (data && data.requiresPin) {
          setPinChild(child);
          setLoading(false);
          return;
        }
        // (A legacy account with no PIN needs a parent to set one before login.)
        setError(studentSessionMessage(res.status, { requiresPinSetup: !!(data && data.requiresPinSetup) }));
        setPin('');
        setLoading(false);
        return;
      }

      localStorage.setItem('mathspark_student_id',   child.id);
      localStorage.setItem('mathspark_student_name', child.name);
      // Many screens read the grade from this device; without it they fall back to Grade 4.
      if (data && typeof data.grade === 'number') {
        localStorage.setItem('mathspark_student_grade', String(data.grade));
      }
      router.push('/home');
    } catch (err) {
      logError('[student/login] sign in', err);
      setError(TRY_AGAIN);
      setLoading(false);
    }
  }

  async function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pinChild || !pin) return;
    await selectChild(pinChild, pin);
  }

  const below = (
    <>
      <Card>
        <p className="text-label text-ink-muted text-center mb-3">New to MathSpark?</p>
        <Button variant="secondary" full href="/start">Start here</Button>
      </Card>
      <p className="text-center text-label text-ink-muted">
        Are you a parent?{' '}
        <Link href="/auth/login" className={textLinkClass}>Parent sign in</Link>
      </p>
      <p className="text-center text-label text-ink-muted">
        <Link href="/auth/parent-link/request" className={textLinkClass}>Get the parent link by email</Link>
      </p>
    </>
  );

  if (pinChild) {
    return (
      <AuthScreen
        title="Student sign in"
        backHref="/"
        backLabel="Back to the front page"
        sparky="kind"
        heading={`Hi ${displayName(pinChild.name)}!`}
        line="Type your 4-number PIN"
        below={below}
      >
        <form onSubmit={handlePinSubmit} className="space-y-4">
          <PinField
            id="student-pin" label="Your PIN" autoFocus autoComplete="off" large
            value={pin} onChange={(v) => { setPin(v); setError(''); }}
          />
          <FormMessage>{error}</FormMessage>
          <Button type="submit" full loading={loading} disabled={pin.length !== 4}>Let&apos;s go!</Button>
          <Button variant="secondary" full onClick={() => { setPinChild(null); setPin(''); setError(''); }}>
            Pick a different profile
          </Button>
        </form>
      </AuthScreen>
    );
  }

  if (children) {
    return (
      <AuthScreen
        title="Student sign in"
        backHref="/"
        backLabel="Back to the front page"
        sparky="cheering"
        heading="Who are you?"
        line="Tap your name"
        below={below}
      >
        <div className="space-y-3">
          {children.map((child) => (
            <Button key={child.id} variant="secondary" full icon="child" disabled={loading} onClick={() => selectChild(child)}>
              {child.name}
            </Button>
          ))}
          <FormMessage>{error}</FormMessage>
          <p className="text-center">
            <button type="button" onClick={() => { setChildren(null); setError(''); }} className={textLinkClass}>
              Use a different email
            </button>
          </p>
        </div>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Student sign in"
      backHref="/"
      backLabel="Back to the front page"
      sparky="hello"
      heading="Welcome back!"
      line="Type your parent's email to find your profile"
      below={below}
    >
      <form onSubmit={handleLookup} className="space-y-4">
        <Field
          id="parent-email" type="email" label="Parent's email address" required autoComplete="email"
          inputMode="email" value={email} onChange={(v) => { setEmail(v); setError(''); }}
          help="The one a grown-up typed when you signed up."
        />
        <FormMessage>{error}</FormMessage>
        <Button type="submit" full loading={loading}>Find my profile</Button>
      </form>
    </AuthScreen>
  );
}
