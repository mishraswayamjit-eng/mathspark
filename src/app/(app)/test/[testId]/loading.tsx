import TestSessionSkeleton from './TestSessionSkeleton';

// The same placeholder page.tsx shows while the test loads, so the child never
// sees the /test menu first.
export default function TestSessionLoading() {
  return <TestSessionSkeleton />;
}
