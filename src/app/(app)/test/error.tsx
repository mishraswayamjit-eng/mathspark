'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';
import { buttonClass } from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import { useErrorRetry } from '@/components/shell/useErrorRetry';

export default function TestError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logError('[/test error boundary]', error);
  }, [error]);

  const retry = useErrorRetry(reset);
  return (
    <div className="min-h-screen bg-paper flex flex-col justify-center max-w-lg mx-auto px-4 gap-3">
      <EmptyState
        mood="thinking"
        title="Oops! Sparky tripped over a number"
        line="We couldn't load your test. Don't worry — your progress is saved!"
        action={{ label: 'Try again', onClick: retry }}
      />
      {/* A plain link on purpose: a full page load clears the error for good. */}
      <a href="/test" className={buttonClass({ variant: 'secondary', full: true })}>
        Back to tests
      </a>
    </div>
  );
}
