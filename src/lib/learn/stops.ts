// The stops on a topic page (design/NOTEBOOK-BUILD-PLAN.md 5.8): the topic as a
// page of the notebook, walked one stop at a time.
//
// Pure: no React, no fetch, no database. It only rearranges what the topic page
// already has:
//   - the content links the page builds on the server (its "Watch" and "Do"
//     groups, src/app/(app)/topic/[nodeId]/topicContent.ts),
//   - the practice link and its one-line summary,
//   - the child's standing in the topic (band and answers), from /api/dashboard,
//     which the page already loads for its standing card.
// It adds no link and changes no destination, and it never claims progress the
// data does not show.
//
// The stops, in order (a stop with nothing in it is left out; Practise is always there):
//   1. watch     "Watch and learn"  every "Watch" link: Living Maths, the lesson,
//                                   solved examples, stories
//   2. practise  "Practise it"      Practise first, then hands-on, the concept
//                                   trainer and tricks
//   3. check     "Check it"         the skill drill and flashcards
//
// A stop's state:
//   next   the one thing to do now. It is the very same choice as the standing
//          card's button (nextStepFor in src/components/topics/topicStanding.ts),
//          so the path and the card never disagree: "watch" when the child has
//          not begun or is finding it hard and there is something to watch,
//          otherwise "practise".
//   done   only Practise can be done, and only when the band is Mastered. Nothing
//          the page loads records watching a lesson, a drill or flashcards, so
//          those stops are never shown as done.
//   later  open any time, just not the suggestion right now. Nothing is locked.
// While the child's progress is still arriving no stop is "next" or "done".

import { nextStepFor, type TopicStanding } from '@/components/topics/topicStanding';

export type StopId = 'watch' | 'practise' | 'check';
export type StopState = 'done' | 'next' | 'later';

/** One content link, as the topic page builds it. */
export interface StopLink {
  /** living | lesson | examples | stories | hands-on | trainer | drill | flashcards | trick | practise */
  kind: string;
  href: string;
  title: string;
  sub: string;
}

export interface TopicStop<L extends StopLink = StopLink> {
  id: StopId;
  /** 1-based position among the stops that are shown. */
  number: number;
  title: string;
  /** One short line under the title. */
  line: string;
  /** Where the stop itself leads: its first link. */
  href: string;
  state: StopState;
  /** The stop's links, in order. The practise stop starts with the practice link. */
  links: L[];
}

/** `L` is the page's own link type; the stops hand the very same objects back. */
export interface StopsInput<L extends StopLink = StopLink> {
  /** The page's "Watch" links, in order. */
  watch: L[];
  /** The page's "Do" links, in order (without Practise). */
  do: L[];
  /** The practice link for this topic (kind `practise`): always the first link of the practise stop. */
  practice: L;
  /** The child's standing in the topic, or null when it is not known. */
  standing: TopicStanding | null;
  /** True while the child's progress is still arriving. */
  pending?: boolean;
}

/** "Do" links that check what the child knows; the rest of "Do" belongs with Practise. */
const CHECK_KINDS: readonly string[] = ['drill', 'flashcards'];

const TITLE: Readonly<Record<StopId, string>> = {
  watch: 'Watch and learn',
  practise: 'Practise it',
  check: 'Check it',
};

const LINE: Readonly<Record<StopId, string>> = {
  watch: 'See how it works, one step at a time',
  practise: 'Have a go at questions that grow with you',
  check: 'Quick checks that make it stick',
};

/** What a child reads for a stop's state. */
export const STOP_STATE_LABEL: Readonly<Record<StopState, string>> = {
  done: 'Done',
  next: 'Next',
  later: 'Any time',
};

/** The ordered stops for one topic (see the top of this file for the rules). */
export function buildStops<L extends StopLink>(input: StopsInput<L>): TopicStop<L>[] {
  const { watch, practice, standing, pending = false } = input;

  const practiseLinks: L[] = [practice];
  const checkLinks: L[] = [];
  for (let i = 0; i < input.do.length; i++) {
    const link = input.do[i];
    if (CHECK_KINDS.indexOf(link.kind) !== -1) checkLinks.push(link);
    else practiseLinks.push(link);
  }

  const groups: Array<{ id: StopId; links: L[] }> = [];
  if (watch.length > 0) groups.push({ id: 'watch', links: watch.slice() });
  groups.push({ id: 'practise', links: practiseLinks });
  if (checkLinks.length > 0) groups.push({ id: 'check', links: checkLinks });

  // The same rule as the standing card's one next step.
  const step = pending ? null : nextStepFor(standing, watch.length > 0);
  const mastered = !pending && standing !== null && standing.band.id === 'mastered';

  return groups.map((g, i) => {
    let state: StopState = 'later';
    if (g.id === 'practise' && mastered) state = 'done';
    else if (step && g.id === step.kind) state = 'next';
    return {
      id: g.id,
      number: i + 1,
      title: TITLE[g.id],
      line: LINE[g.id],
      href: g.links[0].href,
      state,
      links: g.links,
    };
  });
}

/** The stop that is "next", or null. */
export function nextStop<L extends StopLink>(stops: TopicStop<L>[]): TopicStop<L> | null {
  for (let i = 0; i < stops.length; i++) if (stops[i].state === 'next') return stops[i];
  return null;
}
