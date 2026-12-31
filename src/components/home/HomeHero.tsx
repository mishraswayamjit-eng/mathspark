'use client';

import { useEffect, useRef } from 'react';
import type { NextAction } from '@/lib/brain/nextAction';
import type { ContinueTopic } from '@/lib/student/homeView';
import { useLook } from '@/lib/look/LookProvider';
import NextActionCard, { recordRecommendation } from '@/components/home/NextActionCard';
import { HeroCard } from '@/components/home/HomeParts';
import HomeHeroAdventure from '@/components/home/HomeHeroAdventure';
import { heroView } from '@/components/home/heroView';

// Home's "Next up" hero: one of the three look layouts the plan allows
// (design/PLAYFUL-WORLD-BUILD-PLAN.md section 2). Two views fed by the same data:
//
//   Notebook   the taped card (NextActionCard, or HeroCard with no suggestion),
//              exactly as before looks existed
//   Adventure  the card standing in its topic's place (HomeHeroAdventure)
//
// The look is read here, inside the part, so the Home page never names one.
// With LOOK_CHOOSER off useLook() is always Notebook and the markup is unchanged.

export interface HomeHeroProps {
  /** The suggestions (the first one is the hero). */
  actions: NextAction[];
  /** The topic to carry on with when there is no suggestion. */
  continueTopic: ContinueTopic | null;
}

export default function HomeHero({ actions, continueTopic }: HomeHeroProps) {
  const { look } = useLook();
  if (look === 'world') return <AdventureView actions={actions} continueTopic={continueTopic} />;
  return actions.length > 0 ? (
    <NextActionCard actions={actions} surface="home" primaryOnly hero />
  ) : (
    <HeroCard continueTopic={continueTopic} />
  );
}

/** The Adventure view, recording "shown" and "taken" exactly as NextActionCard does. */
function AdventureView({ actions, continueTopic }: HomeHeroProps) {
  const view = heroView(actions, continueTopic);
  const action = view.action;
  const shownFor = useRef<string | null>(null);

  useEffect(() => {
    if (!action || shownFor.current !== null) return;
    shownFor.current = action.id;
    recordRecommendation('shown', action, 'home');
  }, [action]);

  return (
    <HomeHeroAdventure
      view={view}
      onClick={action ? () => recordRecommendation('taken', action, 'home') : undefined}
    />
  );
}
