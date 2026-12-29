'use client';

import ErrorScreen from '@/components/ui/ErrorScreen';
import ParentFrame from './_parts/ParentFrame';

// The parent area's error screen: calm, for a grown-up (a drawn icon, no
// Sparky), in the parent frame. One way forward: try again.
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ParentFrame header={{ title: 'Parent dashboard' }} width="narrow">
      <div className="pt-2 tab:pt-6">
        <ErrorScreen
          layout="inline"
          icon="parent"
          error={error}
          reset={reset}
          logAs="[parent] error boundary"
          title="The parent dashboard hit a bump"
          line="Nothing is lost. Please try again."
        />
      </div>
    </ParentFrame>
  );
}
