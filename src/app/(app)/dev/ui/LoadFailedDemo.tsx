'use client';

import LoadFailed from '@/components/ui/LoadFailed';

// The gallery page is a server component, and a function cannot cross from a server
// component into a client one, so the "Try again" handler lives here.
export default function LoadFailedDemo() {
  return <LoadFailed onRetry={() => {}} />;
}
