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
  useEffect(() => logError('[practice/daily] error boundary', error), [error]);
  const retry = useErrorRetry(reset);
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-paper p-8">
      <EmptyState
        bare
        mood="thinking"
        title="Daily practice hit a snag"
        line="Sparky tripped over a number. Let's try again!"
        action={{ label: 'Try again', onClick: retry }}
      />
    </div>
  );
}
