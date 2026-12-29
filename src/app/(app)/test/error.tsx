'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';
import { buttonClass } from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';
import { useErrorRetry } from '@/components/shell/useErrorRetry';

// Kind and plain, in the Notebook look: Sparky (kind), one line, try again,
// and a way back to the tests.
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
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[460px] space-y-3">
        <Card pop pad="lg">
          <EmptyState
            bare
            mood="kind"
            title="Oops! Sparky tripped over a number"
            line="We couldn't load your test. Don't worry — your progress is saved!"
            action={{ label: 'Try again', onClick: retry }}
          />
        </Card>
        {/* A plain link on purpose: a full page load clears the error for good. */}
        <a href="/test" className={buttonClass({ variant: 'secondary', full: true })}>
          Back to tests
        </a>
      </div>
    </div>
  );
}
