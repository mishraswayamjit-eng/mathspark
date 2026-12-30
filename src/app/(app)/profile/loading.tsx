'use client';

import { useRouter } from 'next/navigation';
import { ProfileSkeleton } from './ProfileSections';

// The same placeholder page.tsx shows while the profile arrives. It is a client
// part because its back arrow is a button (back in history, else Home), as on
// the page.
export default function ProfileLoading() {
  const router = useRouter();
  const goBack = () => (window.history.length > 1 ? router.back() : router.push('/home'));
  return <ProfileSkeleton onBack={goBack} />;
}
