'use client';

import ErrorScreen from '@/components/ui/ErrorScreen';

// Kind and plain: Sparky (kind), one line, one way forward (src/components/ui/ErrorScreen.tsx).
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorScreen
      error={error}
      reset={reset}
      logAs="[learn] error boundary"
      title="The learning page tripped up!"
      line="Oops! Sparky tripped over a number. Let's try again!"
    />
  );
}
