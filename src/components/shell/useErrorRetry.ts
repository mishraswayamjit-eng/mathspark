'use client';

import { startTransition, useCallback } from 'react';
import { useRouter } from 'next/navigation';

/**
 * "Try again" for an error boundary. In Next 14, `reset()` alone only re-renders
 * the client part of the segment: a Server Component that threw is not asked
 * for again, so the same error comes straight back. Refreshing the route inside
 * a transition, then resetting, fetches the server part again and clears the
 * boundary when that works.
 */
export function useErrorRetry(reset: () => void): () => void {
  const router = useRouter();
  return useCallback(() => {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }, [router, reset]);
}
