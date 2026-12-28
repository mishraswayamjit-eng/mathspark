'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';
import { useErrorRetry } from '@/components/shell/useErrorRetry';
import EmptyState from '@/components/ui/EmptyState';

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
    <div className="min-h-screen bg-paper px-4 flex flex-col justify-center">
      <EmptyState
        title="Oops! Sparky tripped over a number."
        line="Nothing is lost. Let's try that again!"
        action={{ label: 'Try again', onClick: retry }}
      />
    </div>
  );
}
