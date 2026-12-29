import ProgressSkeleton from './ProgressSkeleton';

// The same placeholder page.tsx shows while the numbers arrive, so the two never
// show one after the other.
export default function ProgressLoading() {
  return <ProgressSkeleton />;
}
