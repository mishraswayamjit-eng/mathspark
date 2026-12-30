'use client';

import PageHeader from '@/components/ui/PageHeader';
import ErrorScreen from '@/components/ui/ErrorScreen';

// Kind and plain, in the Notebook look: the page's header, then Sparky (kind),
// one line and one way forward.
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorScreen
      header={<PageHeader title="Sparky's Cards" backHref="/practice" />}
      error={error}
      reset={reset}
      logAs="[flashcards] error boundary"
      title="Oops! The flashcards got in a muddle!"
      line="Sparky tripped over a card. Let's try again!"
    />
  );
}
