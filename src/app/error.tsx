'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';
import { useErrorRetry } from '@/components/shell/useErrorRetry';
import EmptyState from '@/components/ui/EmptyState';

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
    <div className="flex flex-col items-center justify-center min-h-screen bg-paper p-8">
      <EmptyState
        bare
        mood="thinking"
        title="Oops! Sparky tripped over a number!"
        line="Let's pick it up and try that again."
        action={{ label: 'Try again', onClick: retry }}
      />
    </div>
  );
}
