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
  useEffect(() => logError('[learn] error boundary', error), [error]);
  const retry = useErrorRetry(reset);
  return (
    <div className="min-h-screen bg-paper px-4 pt-16 pb-24">
      <div className="max-w-lg mx-auto">
        <EmptyState
          mood="thinking"
          title="The learning page tripped up!"
          line="Oops! Sparky tripped over a number. Let's try again!"
          action={{ label: 'Try again', onClick: retry }}
        />
      </div>
    </div>
  );
}
