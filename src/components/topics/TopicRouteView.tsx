'use client';

import { useLook } from '@/lib/look/LookProvider';
import TopicRouteNotebook, { type TopicRouteProps } from '@/components/topics/TopicRouteNotebook';
import TopicRouteWorld from '@/components/topics/TopicRouteWorld';
import LevelPicker, { useLevelChoice } from '@/components/topics/LevelPicker';
import TimedSetEntry from '@/components/topics/TimedSetEntry';
import { practiceHrefWithLevel } from '@/lib/practice/level';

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
//
// "Pick a level" (every grade): the child's level choice lives here, so both looks get
// the same picker and a practice link that already carries the level (`level=<level>`;
// Mixed adds nothing). "Pick a chapter" builds its rows from that link, so a chapter and
// a level combine.
//
// "Timed set" (src/lib/timedSet.ts): drawn for both looks after the level picker when the
// server offers one for this topic (`timedSetOffer`).

export type TopicRouteViewProps = TopicRouteProps;

export default function TopicRouteView(props: TopicRouteViewProps) {
  const { look } = useLook();
  const [level, setLevel] = useLevelChoice();
  const withLevel: TopicRouteViewProps = {
    ...props,
    practiceHref: practiceHrefWithLevel(props.practiceHref, level),
    levelPicker: <LevelPicker value={level} onChange={setLevel} />,
    timedSet: props.timedSetOffer ? <TimedSetEntry offer={props.timedSetOffer} /> : undefined,
  };
  if (look === 'world') return <TopicRouteWorld {...withLevel} />;
  return <TopicRouteNotebook {...withLevel} />;
}
