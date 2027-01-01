'use client';

import { createContext, useContext, type ReactNode } from 'react';

// The PAST_PAPERS_ENABLED switch for client components (src/lib/pastPapers.ts). The app's
// layout reads it on the server and puts it here; screens read it with usePastPapersEnabled().
// Outside the provider (developer stories): on, today's behaviour.

const PastPapersContext = createContext<boolean>(true);

export function PastPapersSetting({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return <PastPapersContext.Provider value={enabled}>{children}</PastPapersContext.Provider>;
}

/** Whether the "Past papers" section and its labels are shown. */
export function usePastPapersEnabled(): boolean {
  return useContext(PastPapersContext);
}
