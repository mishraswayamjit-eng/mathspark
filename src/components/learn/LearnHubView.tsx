'use client';

import { useLook } from '@/lib/look/LookProvider';
import LearnHubNotebook, { type LearnHubProps } from '@/components/learn/LearnHubNotebook';
import LearnHubWorld from '@/components/learn/LearnHubWorld';

// The Learn hub: one of the three look layouts the plan allows
// (design/PLAYFUL-WORLD-BUILD-PLAN.md section 2). The page (src/app/(app)/learn/page.tsx)
// loads the grade, the child's progress and the Living Maths count, and renders this; this part alone reads the
// look and draws the matching view. Both views take the same data and show the same
// topics, links, words, order and test ids (src/components/topics/TopicList.tsx draws
// the topic rows in both).
//
//   Notebook: LearnHubNotebook (topic rows by family; Sparky's note beside them on a laptop).
//   Adventure: LearnHubWorld (a sea map of the families above the same rows).

export type LearnHubViewProps = LearnHubProps;

export default function LearnHubView({ grade, progress, livingServed }: LearnHubViewProps) {
  const { look } = useLook();
  if (look === 'world') return <LearnHubWorld grade={grade} progress={progress} livingServed={livingServed} />;
  return <LearnHubNotebook grade={grade} progress={progress} livingServed={livingServed} />;
}
