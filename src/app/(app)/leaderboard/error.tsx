'use client';

import { useEffect } from 'react';
import DuoButton from '@/components/DuoButton';
import { logError } from '@/lib/logger';
import { useErrorRetry } from '@/components/shell/useErrorRetry';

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
    <div className="flex flex-col items-center justify-center min-h-screen bg-paper gap-4 p-8 text-center">
      <p className="text-5xl" aria-hidden="true">🏆</p>
      <h2 className="text-heading text-ink">The league is taking a short break</h2>
      <p className="text-ink-muted text-sm font-medium">
        We couldn&apos;t load the leaderboard just now. Let&apos;s try again!
      </p>
      <DuoButton variant="blue" onClick={retry}>Try Again</DuoButton>
    </div>
  );
}
