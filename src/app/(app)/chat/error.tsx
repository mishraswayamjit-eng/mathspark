'use client';

import { useEffect } from 'react';
import Button from '@/components/ui/Button';
import { logError } from '@/lib/logger';
import { useErrorRetry } from '@/components/shell/useErrorRetry';

export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => logError('[chat] error boundary', error), [error]);
  const retry = useErrorRetry(reset);
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-paper gap-4 p-8 text-center">
      <p className="text-5xl" aria-hidden="true">&#x1F4AC;</p>
      <h2 className="font-display text-heading text-ink">The chat ran into trouble!</h2>
      <p className="text-ink-muted text-label">Oops! Sparky tripped over a number. Let&apos;s try again!</p>
      <Button onClick={retry}>Try Again</Button>
    </div>
  );
}
