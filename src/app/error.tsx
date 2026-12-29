'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';
import { useErrorRetry } from '@/components/shell/useErrorRetry';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';

// The last error boundary inside the root layout (no app shell here, so it brings the paper).
// Kind and plain, in the Notebook look: Sparky (kind), one line, one way forward.
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => logError('[root] error boundary', error), [error]);
  const retry = useErrorRetry(reset);
  return (
    <div className="min-h-screen bg-paper flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[460px]">
        <Card pop pad="lg">
          <EmptyState
            bare
            mood="kind"
            title="Oops! Sparky tripped over a number!"
            line="Let's pick it up and try that again."
            action={{ label: 'Try again', onClick: retry }}
          />
        </Card>
      </div>
    </div>
  );
}
