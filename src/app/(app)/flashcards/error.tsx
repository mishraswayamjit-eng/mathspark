'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';
import { useErrorRetry } from '@/components/shell/useErrorRetry';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';

export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => logError('[flashcards] error boundary', error), [error]);
  const retry = useErrorRetry(reset);
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Sparky's Cards" backHref="/practice" />
      <div className="max-w-lg mx-auto px-4 pt-6">
        <EmptyState
          title="Oops! The flashcards got in a muddle!"
          line="Sparky tripped over a card. Let's try again!"
          action={{ label: 'Try Again', onClick: retry }}
        />
      </div>
    </div>
  );
}
