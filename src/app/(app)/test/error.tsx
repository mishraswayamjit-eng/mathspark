'use client';

import { buttonClass } from '@/components/ui/Button';
import ErrorScreen from '@/components/ui/ErrorScreen';

// Kind and plain, in the Notebook look: Sparky (kind), one line, try again,
// and a way back to the tests.
export default function TestError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorScreen
      error={error}
      reset={reset}
      logAs="[/test error boundary]"
      title="Oops! Sparky tripped over a number"
      line="We couldn't load your test. Don't worry — your progress is saved!"
    >
      {/* A plain link on purpose: a full page load clears the error for good. */}
      <a href="/test" className={buttonClass({ variant: 'secondary', full: true })}>
        Back to tests
      </a>
    </ErrorScreen>
  );
}
