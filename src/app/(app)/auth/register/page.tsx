'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const router = useRouter();
  const [form,    setForm]    = useState({ name: '', email: '', password: '', phone: '' });
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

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
      const data = await res.json();

      if (!res.ok) { setError(data.error ?? 'Registration failed.'); setLoading(false); return; }

      // Auto-login after registration
      const result = await signIn('credentials', {
        email:    form.email,
        password: form.password,
        redirect: false,
      });

      if (result?.ok) router.push('/parent/dashboard');
      else { setError('Account created! Please sign in.'); router.push('/auth/login'); }
    } catch {
      setError("We couldn't finish that. Please try again.");
      setLoading(false);
    }
  }

  function field(k: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));
  }

  return (
    <div className="min-h-screen bg-paper flex flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">🌱</div>
          <h1 className="text-2xl font-extrabold text-ink">Create your account</h1>
          <p className="text-ink-muted text-sm mt-1">Start your child's IPM journey today</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text" placeholder="Your name" required
            aria-label="Your name"
            value={form.name} onChange={field('name')}
            className="w-full bg-white border-2 border-line rounded-control px-4 py-3 text-ink placeholder:text-ink-muted outline-none focus:border-action focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          />
          <input
            type="email" name="email" id="email" placeholder="Email address" required autoComplete="username"
            aria-label="Email address"
            value={form.email} onChange={field('email')}
            className="w-full bg-white border-2 border-line rounded-control px-4 py-3 text-ink placeholder:text-ink-muted outline-none focus:border-action focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          />
          <input
            type="password" name="password" id="new-password" placeholder="Password (8+ characters, a letter and a number)" required minLength={8} maxLength={128} autoComplete="new-password"
            aria-label="Password (8+ characters, a letter and a number)"
            value={form.password} onChange={field('password')}
            className="w-full bg-white border-2 border-line rounded-control px-4 py-3 text-ink placeholder:text-ink-muted outline-none focus:border-action focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          />
          <input
            type="tel" placeholder="Phone number (optional)"
            aria-label="Phone number (optional)"
            value={form.phone} onChange={field('phone')}
            className="w-full bg-white border-2 border-line rounded-control px-4 py-3 text-ink placeholder:text-ink-muted outline-none focus:border-action focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          />

          {error && <p className="text-retry bg-retry-soft border-2 border-retry rounded-control px-3 py-2 text-sm text-center font-semibold">{error}</p>}

          <button
            type="submit" disabled={loading}
            className="w-full bg-action hover:bg-action-dark disabled:opacity-50 text-white font-extrabold py-4 rounded-control border-2 border-ink shadow-hard-sm text-lg transition-colors mt-2"
          >
            {loading ? 'Creating account…' : 'Create Account →'}
          </button>
        </form>

        <p className="text-center text-ink-muted text-sm mt-6">
          Already have an account?{' '}
          <Link href="/auth/login" className="text-action font-semibold hover:underline">
            Sign in
          </Link>
        </p>
        <p className="text-center mt-4">
          <Link href="/pricing" className="text-ink-muted text-xs hover:text-ink transition-colors">
            View plans & pricing →
          </Link>
        </p>
      </div>
    </div>
  );
}
