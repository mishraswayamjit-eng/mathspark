'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';
import { useErrorRetry } from '@/components/shell/useErrorRetry';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';

// Kind and plain, in the Notebook look: Sparky (kind), one line, one way forward.
export default function LeaderboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // The technical message goes to the log, never to the child.
  useEffect(() => logError('[leaderboard] error boundary', error), [error]);
  const retry = useErrorRetry(reset);
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[460px]">
        <Card pop pad="lg">
          <EmptyState
            bare
            mood="kind"
            title="The league is taking a short break"
            line="We couldn&apos;t load the leaderboard just now. Let&apos;s try again!"
            action={{ label: 'Try again', onClick: retry }}
          />
        </Card>
      </div>
    </div>
  );
}
