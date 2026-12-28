'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { activeTab, isBottomNavHidden, type TabHref } from '@/lib/navVisibility';

const NAV: { href: TabHref; emoji: string; label: string }[] = [
  { href: '/home',     emoji: '🏠', label: 'Today'    },
  { href: '/learn',    emoji: '📖', label: 'Learn'    },
  { href: '/practice', emoji: '⚡', label: 'Practise' },
  { href: '/progress', emoji: '📊', label: 'Progress' },
];

function NavBar({ from }: { from: string | null }) {
  const pathname = usePathname();

  // Hide on landing, auth, parent, student, pricing, onboarding, seed, test engine pages,
  // public profiles, and during a practice session (/practice/<topicId>)
  if (isBottomNavHidden(pathname)) return null;

  // Which tab is lit: see activeTab in src/lib/navVisibility.ts.
  const current = activeTab(pathname, from);

  return (
    <nav aria-label="Main" className="fixed bottom-0 left-0 right-0 bg-card z-50 border-t-2 border-ink pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-lg mx-auto flex h-16">
        {NAV.map(({ href, emoji, label }) => {
          const active = current === href;
          const baseClass = 'flex-1 flex flex-col items-center justify-center py-2 min-h-[56px] text-caption transition-colors transition-transform active:scale-95 border-t-4 relative';

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`${baseClass} ${
                active
                  ? 'text-action border-action'
                  : 'text-ink-muted border-transparent hover:text-ink'
              }`}
            >
              <span className="text-xl mb-0.5" aria-hidden="true">{emoji}</span>
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Reads the `?from=` hint. Kept apart so only this part waits on the query string. */
function NavBarWithOrigin() {
  const searchParams = useSearchParams();
  return <NavBar from={searchParams.get('from')} />;
}

export default function BottomNav() {
  // If the query string is not available yet, the bar still shows (lit as if
  // the page had no hint, until the hint is known).
  return (
    <Suspense fallback={<NavBar from={null} />}>
      <NavBarWithOrigin />
    </Suspense>
  );
}
