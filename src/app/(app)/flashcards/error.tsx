'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';
import { useErrorRetry } from '@/components/shell/useErrorRetry';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';

// Kind and plain, in the Notebook look: the page's header, then Sparky (kind),
// one line and one way forward.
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
    <div className="pb-24 tab:pb-12">
      <PageHeader title="Sparky's Cards" backHref="/practice" />
      <div className="px-4 pt-8 tab:px-0 tab:pt-6 flex justify-center">
        <div className="w-full max-w-[460px]">
          <Card pop pad="lg">
            <EmptyState
              bare
              mood="kind"
              title="Oops! The flashcards got in a muddle!"
              line="Sparky tripped over a card. Let's try again!"
              action={{ label: 'Try again', onClick: retry }}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
