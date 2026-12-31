'use client';

import { useLook } from '@/lib/look/LookProvider';
import TopicRouteNotebook, { type TopicRouteProps } from '@/components/topics/TopicRouteNotebook';
import TopicRouteWorld, { type TopicRouteWorldSlots } from '@/components/topics/TopicRouteWorld';

// The body of a topic page (its standing card and its stops): one of the three look
// layouts the plan allows (design/PLAYFUL-WORLD-BUILD-PLAN.md section 2). The page and
// TopicPageBody hand it the data; this part alone reads the look and draws the matching
// view. Both views build their stops with the same rule (src/lib/learn/stops.ts) and
// show the same stops, states, rows, words and test ids, and the same "Pick a chapter"
// list (ChapterPicker) in the Practise it stop.
//
//   Notebook: TopicRouteNotebook (stops joined by a pencil line).
//   Adventure: TopicRouteWorld (island stops on a dotted sea route; an overview of the
//     stops from 1180px).

export type TopicRouteViewProps = TopicRouteProps & TopicRouteWorldSlots;

export default function TopicRouteView(props: TopicRouteViewProps) {
  const { look } = useLook();
  if (look === 'world') return <TopicRouteWorld {...props} />;
  const { scene, island, ...rest } = props;
  void scene;
  void island;
  return <TopicRouteNotebook {...rest} />;
}
