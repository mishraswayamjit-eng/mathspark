'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import PricingView from './PricingView';

// /pricing follows the monetization switch (src/lib/monetization.ts). Switched
// off, the page is hidden and visitors go to the front page. The page itself is
// PricingView.

export default function PricingPage() {
  const router = useRouter();

  // Monetization OFF → pricing is hidden; bounce to the home page.
  useEffect(() => {
    if (!MONETIZATION_ENABLED) router.replace('/');
  }, [router]);
  if (!MONETIZATION_ENABLED) return null;

  // The front-door pages sit outside the app shell, so the page gives its own <main>.
  return (
    <main id="main-content">
      <PricingView />
    </main>
  );
}
