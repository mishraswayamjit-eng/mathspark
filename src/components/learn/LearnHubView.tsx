'use client';

import { useLook } from '@/lib/look/LookProvider';
import LearnHubNotebook, { type LearnHubProps } from '@/components/learn/LearnHubNotebook';
import LearnHubWorld, { type LearnHubWorldSlots } from '@/components/learn/LearnHubWorld';

// The Learn hub: one of the three look layouts the plan allows
// (design/PLAYFUL-WORLD-BUILD-PLAN.md section 2). The page (src/app/(app)/learn/page.tsx)
// loads the grade and the child's progress and renders this; this part alone reads the
// look and draws the matching view. Both views take the same data and show the same
// topics, links, words, order and test ids (src/components/topics/TopicList.tsx draws
// the topic rows in both).
//
//   Notebook: LearnHubNotebook (topic rows by family; Sparky's note beside them on a laptop).
//   Adventure: LearnHubWorld (a sea map of the families above the same rows).

export type LearnHubViewProps = LearnHubProps & LearnHubWorldSlots;

export default function LearnHubView({ grade, progress, ...slots }: LearnHubViewProps) {
  const { look } = useLook();
  if (look === 'world') return <LearnHubWorld grade={grade} progress={progress} {...slots} />;
  return <LearnHubNotebook grade={grade} progress={progress} />;
}
