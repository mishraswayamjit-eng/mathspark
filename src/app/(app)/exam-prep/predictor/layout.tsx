import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { isPastPapersEnabled } from '@/lib/pastPapers';

// The IPM predictor is built from past papers, so it sits behind the "Past papers" switch
// (PAST_PAPERS_ENABLED, src/lib/pastPapers.ts) like every other past-paper surface: with
// the switch off the page is not there (the not-found screen), no link leads to it, and
// GET /api/ipm-predictor refuses kindly. With it on, the page is unchanged.
export default function PredictorLayout({ children }: { children: ReactNode }) {
  if (!isPastPapersEnabled()) notFound();
  return <>{children}</>;
}
