'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';
import { useErrorRetry } from '@/components/shell/useErrorRetry';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';

// Kind and plain, in the Notebook look: Sparky (kind), one line, one way forward.
export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => logError('[start] error boundary', error), [error]);
  const retry = useErrorRetry(reset);
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[460px]">
        <Card pop pad="lg">
          <EmptyState
            bare
            mood="kind"
            title="Oops! Sparky tripped over a number."
            line="Nothing is lost. Let's try that again!"
            action={{ label: 'Try again', onClick: retry }}
          />
        </Card>
      </div>
    </div>
  );
}
