'use client';

import ErrorScreen from '@/components/ui/ErrorScreen';

// The last error boundary inside the root layout (no app shell here, so it brings the paper).
// Kind and plain, in the Notebook look: Sparky (kind), one line, one way forward.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorScreen
      layout="screen"
      error={error}
      reset={reset}
      logAs="[root] error boundary"
      title="Oops! Sparky tripped over a number!"
      line="Let's pick it up and try that again."
    />
  );
}
