'use client';

import ErrorScreen from '@/components/ui/ErrorScreen';

// Kind and plain: Sparky (kind), one line, one way forward (src/components/ui/ErrorScreen.tsx).
export default function PracticeError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorScreen
      error={error}
      reset={reset}
      logAs="[practice] error boundary"
      title="Oops! Sparky tripped over a number!"
      line="Your answers so far are saved. Let's try again!"
    />
  );
}
