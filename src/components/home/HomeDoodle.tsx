'use client';

import { useLook } from '@/lib/look/LookProvider';

/**
 * A pencil loop-and-arrow in the margin (home.html `.doodle`). Laptop only;
 * decoration. A Notebook drawing: the Adventure look has no pencil doodles, so
 * it is left out there (read inside this part of Home's look layout).
 */
export default function HomeDoodle() {
  const { look } = useLook();
  if (look === 'world') return null;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 70 60"
      width="70"
      height="60"
      className="hidden lap:block absolute top-6 right-[400px] text-ink-muted/40 pointer-events-none"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ filter: 'url(#rough)' }}
    >
      <path d="M8 40c8-22 20-30 30-22s-4 24-12 16 6-24 34-22" />
      <path d="m52 4 9 8-11 5" />
    </svg>
  );
}
