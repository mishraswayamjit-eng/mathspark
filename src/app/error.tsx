'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';
import { useErrorRetry } from '@/components/shell/useErrorRetry';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => logError('[root] error boundary', error), [error]);
  const retry = useErrorRetry(reset);
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-paper p-8 text-center">
      <div className="text-6xl mb-4" aria-hidden="true">🧮</div>
      <h2 className="text-xl font-extrabold text-ink mb-2">
        Oops! Sparky tripped over a number!
      </h2>
      <p className="text-ink-muted text-sm mb-6">Let&apos;s pick it up and try that again.</p>
      <button
        onClick={retry}
        className="min-h-[48px] bg-action text-white font-extrabold rounded-control border-2 border-ink shadow-hard-sm px-8 py-3"
      >
        Try Again
      </button>
    </div>
  );
}
