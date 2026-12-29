'use client';

import { useRouter } from 'next/navigation';
import { PublicProfileSkeleton } from './PublicProfileView';

// A public profile has its own placeholder (the one page.tsx shows), so it does
// not show the "my profile" one first. A client part: its back arrow is a button.
export default function PublicProfileLoading() {
  const router = useRouter();
  const goBack = () => (window.history.length > 1 ? router.back() : router.push('/home'));
  return <PublicProfileSkeleton onBack={goBack} />;
}
