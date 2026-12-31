import ThenList from '@/components/home/ThenList';
import MilestoneCard from '@/components/home/MilestoneCard';
import HomeSkeleton from '@/components/home/HomeSkeleton';
import { HomeGrid, HomeDoodle } from '@/components/home/HomeLayout';
import { Greeting, RecentWinCard, SparkyNote, StatsChips, TrialNote, dateForIndia } from '@/components/home/HomeParts';
import HomeHero from '@/components/home/HomeHero';
import LookNoteCard from '@/components/look/LookNoteCard';
import { WidePage } from '@/components/ui/PageColumn';
import NudgeStrip from '@/components/home/NudgeStrip';
import { buildThenList } from '@/lib/student/thenList';
import type { ThenItem } from '@/lib/student/thenList';
import { rankNextActions, signalFacts } from '@/lib/brain/nextAction';
import type { NextAction } from '@/lib/brain/nextAction';
import { buildNudges } from '@/lib/brain/rules';
import type { Nudge } from '@/lib/brain/engine';
import { pickReviewTopics, scoreTopics } from '@/lib/brain/topicScore';
import { SIA_AS_SEEN, SIA_LIKE, sampleRankInput } from '@/lib/brain/samples';
import type { SampleChild } from '@/lib/brain/samples';

/**
 * Developer story for the Home screen with fixed sample data: no database, no
 * sign-in. It follows the look (the hero is Home's look layout, HomeHero).
 * `?v=first` shows a first-day child, `?v=skeleton` the loading skeleton,
 * `?v=action` a suggested lesson (with minutes) and a recent win instead of the
 * milestone, `?v=note` the one-time "choose your look" note (shown here whatever
 * LOOK_CHOOSER says; in the app it needs the switch on and no choice yet);
 * `?v=sia` the Sia-like sample child and `?v=sia-seen` the child of the owner's
 * screen (src/lib/brain/samples.ts), both ranked by the real rules (hero, "Then"
 * rows, the one nudge), anything else a child with history. `?family=parts|algebra|number|comparing|shape`
 * puts the next topic in that family (the Adventure hero draws its place); default
 * algebra (Equations).
 */

/** A topic of each family for `?family=`, so the hero can be checked in every place. */
const FAMILY_TOPIC: Record<string, { topicId: string; topicName: string }> = {
  parts: { topicId: 'gr5_fractions', topicName: 'Fractions' },
  algebra: { topicId: 'gr5_equations', topicName: 'Equations' },
  number: { topicId: 'gr5_decimals', topicName: 'Decimals' },
  comparing: { topicId: 'gr5_variation', topicName: 'Ratio and proportion' },
  shape: { topicId: 'gr5_angles', topicName: 'Angles' },
};

const LESSON: NextAction = {
  id: 'lesson|gr5_fractions|',
  ruleId: 'lesson',
  actionType: 'lesson',
  title: 'Fractions: a short lesson',
  reason: 'Sparky has a short lesson ready to warm you up.',
  href: '/learn/hands-on',
  nodeId: 'gr5_fractions',
  minutes: 12,
};

const ROWS: ThenItem[] = [
  {
    id: 'practice:gr5_fractions',
    title: 'Fractions review',
    reason: '8 questions to keep it strong',
    href: '/practice/ch07-08',
    emoji: '',
    icon: 'rocket',
    topicId: 'gr5_fractions',
    minutes: 8,
  },
  {
    id: 'r|gr5_angles|',
    title: 'Angles: watch it move',
    reason: 'A short lesson before you practise',
    href: '/learn/living',
    emoji: '',
    icon: 'book',
    topicId: 'gr5_angles',
    minutes: 4,
  },
  {
    id: 'mock',
    title: 'Try a mock paper',
    reason: 'Two more papers will help you get ready for the IPM',
    href: '/test',
    emoji: '',
    icon: 'paper',
    minutes: 30,
  },
];

/** What Home shows for a sample child, worked out by the same rules as the real page. */
function sampleHome(child: SampleChild): { actions: NextAction[]; rows: ThenItem[]; nudges: Nudge[] } {
  const input = sampleRankInput(child);
  const actions = rankNextActions(input);
  const first = actions[0];
  const rows = buildThenList(
    first ? { href: first.href, topicId: first.nodeId, kind: first.actionType } : null,
    actions.slice(1),
    [],
  );
  const scored = scoreTopics(input.nodes.map(signalFacts));
  const all = buildNudges({
    now: new Date(),
    masteries: [],
    topPriorityNodeId: scored.length > 0 ? scored[0].nodeId : null,
    streakToday: 0,
    streakBeforeToday: 0,
    accuracyDropNodeIds: [],
    daysUntilExam: null,
    daysSinceMock: child.daysSinceLastMock,
    reviewTopics: pickReviewTopics(scored).map((t) => ({ nodeId: t.nodeId, name: t.name, daysSince: t.daysSince ?? 0 })),
  });
  const onScreen = [first?.nodeId, ...rows.map((r) => r.topicId)];
  return { actions, rows, nudges: all.filter((n) => !n.topicId || onScreen.indexOf(n.topicId) === -1) };
}

export default function HomeStory({ searchParams }: { searchParams: { v?: string; family?: string } }) {
  const v = searchParams.v ?? 'full';
  if (v === 'sia' || v === 'sia-seen') {
    const child = v === 'sia' ? SIA_LIKE : SIA_AS_SEEN;
    const { actions, rows, nudges } = sampleHome(child);
    return (
      <WidePage>
        <HomeGrid
          doodle={<HomeDoodle />}
          greeting={<Greeting greeting="Good afternoon" name={child.name} grade={child.grade} date={dateForIndia(new Date())} />}
          next={<HomeHero actions={actions} continueTopic={null} />}
          stats={<StatsChips streak={3} todayXP={40} leagueName="Silver" leagueRank={4} />}
          then={<ThenList items={rows} dailyDone={false} />}
          sparky={
            <>
              <SparkyNote text="Ready to practise?" />
              <NudgeStrip nudges={nudges} />
            </>
          }
        />
      </WidePage>
    );
  }
  const topic = FAMILY_TOPIC[searchParams.family ?? ''] ?? FAMILY_TOPIC.algebra;
  if (v === 'skeleton') return <HomeSkeleton />;
  const first = v === 'first';
  const action = v === 'action';

  return (
    <WidePage>
      <HomeGrid
        doodle={<HomeDoodle />}
        greeting={
          <>
            <Greeting greeting="Good afternoon" name="Aanya" grade={5} date={dateForIndia(new Date())} />
            {v === 'note' ? <LookNoteCard className="mt-4" /> : null}
          </>
        }
        next={
          <HomeHero
            actions={action ? [LESSON] : []}
            continueTopic={
              first
                ? null
                : {
                    topicId: topic.topicId,
                    topicName: topic.topicName,
                    emoji: '',
                    reason: 'You are 3 right answers away from Strong.',
                    url: '/practice/grade5',
                  }
            }
          />
        }
        stats={
          <>
            <StatsChips streak={first ? 0 : 7} todayXP={first ? 0 : 140} leagueName="Silver" leagueRank={first ? null : 4} />
            {first ? null : action ? (
              <RecentWinCard topicName="Fractions" correct={9} attempted={10} pct={90} />
            ) : (
              <MilestoneCard title="Weekly Champion!" description="A whole week of practice!" streak={7} />
            )}
          </>
        }
        then={<ThenList items={first ? [] : ROWS} dailyDone={v === 'done'} />}
        sparky={
          <>
            <SparkyNote text={first ? 'Ready to practise?' : '12 correct today · Ready to practise?'} />
            {first ? null : <TrialNote daysLeft={5} />}
          </>
        }
      />
    </WidePage>
  );
}
