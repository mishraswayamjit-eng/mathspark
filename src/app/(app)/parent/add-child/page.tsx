'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import { logError } from '@/lib/logger';
import { CHILD_GRADES } from '@/lib/parent/childEdit';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Field, { FormMessage, inputClass } from '../../auth/_parts/Field';
import { TOO_MANY_TRIES, TRY_AGAIN } from '../../auth/_parts/messages';
import ParentFrame from '../_parts/ParentFrame';
import IconDisc from '../_parts/IconDisc';

/** A plain message for each way adding a child can be turned down; the server's own text stays in the log. */
function addChildMessage(status: number): string {
  if (status === 429) return TOO_MANY_TRIES;
  if (status === 400) return 'Please check the name and the grade. One parent account can have up to 5 children.';
  if (status === 401) return 'Please sign in again to add a child.';
  return TRY_AGAIN;
}

export default function AddChildPage() {
  const router         = useRouter();
  const { status }     = useSession();
  const [name,    setName]    = useState('');
  const [grade,   setGrade]   = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  if (status === 'unauthenticated') {
    if (typeof window !== 'undefined') router.replace('/auth/login');
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res  = await fetch('/api/parent/children', {
        method:  'POST',
        headers: { 'content-type': 'application/json' },
        body:    JSON.stringify({ name: name.trim(), grade: grade ?? 4 }),
      });

      if (!res.ok) {
        logError('[parent/add-child] add child', new Error(`HTTP ${res.status}`));
        setError(addChildMessage(res.status));
        setLoading(false);
        return;
      }

      router.push('/parent/dashboard');
    } catch (err) {
      logError('[parent/add-child] add child', err);
      setError(TRY_AGAIN);
      setLoading(false);
    }
  }

  function goBack(): void {
    if (window.history.length > 1) router.back();
    else router.push('/parent/dashboard');
  }

  return (
    <ParentFrame
      header={{ title: 'Add a child', onBack: goBack, backLabel: 'Back to the parent dashboard' }}
      width="narrow"
    >
      <div className="space-y-4 pt-2 tab:pt-4">
        <Card pop pad="lg">
          <div className="text-center mb-6">
            <IconDisc name="child" size="lg" className="mx-auto mb-3" />
            <h2 className="font-display text-heading tab:text-display text-ink">Add a child</h2>
            <p className="text-body text-ink-muted mt-1.5">Create your child&apos;s learning profile</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field
              id="child-name" name="name" label="Child's first name" placeholder="e.g. Arjun" required
              autoComplete="off" value={name} onChange={setName}
            />

            <div>
              <label htmlFor="child-grade" className="block text-label font-extrabold text-ink mb-1.5">
                Grade
              </label>
              <select
                id="child-grade"
                value={grade ?? ''} onChange={(e) => setGrade(Number(e.target.value))}
                className={inputClass}
              >
                <option value="" disabled>Select grade</option>
                {CHILD_GRADES.map((g) => (
                  <option key={g} value={g}>Grade {g}</option>
                ))}
              </select>
            </div>

            <FormMessage>{error}</FormMessage>

            <Button type="submit" full disabled={!grade} loading={loading}>
              Add child
            </Button>
          </form>
        </Card>

        <p className="text-label text-ink-muted text-center">
          {MONETIZATION_ENABLED
            ? 'After adding your child, subscribe to unlock full access.'
            : 'After adding your child, set a login PIN for them on your dashboard.'}
        </p>
      </div>
    </ParentFrame>
  );
}
