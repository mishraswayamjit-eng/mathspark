'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';
import { useErrorRetry } from '@/components/shell/useErrorRetry';
import EmptyState from '@/components/ui/EmptyState';
import ParentFrame from './_parts/ParentFrame';

// The parent area's error screen: calm, for a grown-up (a drawn icon, no
// Sparky), in the parent frame. One way forward: try again.
export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => logError('[parent] error boundary', error), [error]);
  const retry = useErrorRetry(reset);
  return (
    <ParentFrame header={{ title: 'Parent dashboard' }} width="narrow">
      <div className="pt-2 tab:pt-6">
        <EmptyState
          icon="parent"
          title="The parent dashboard hit a bump"
          line="Nothing is lost. Please try again."
          action={{ label: 'Try again', onClick: retry }}
        />
      </div>
    </ParentFrame>
  );
}
