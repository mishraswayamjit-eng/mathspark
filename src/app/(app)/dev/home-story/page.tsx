import ThenList from '@/components/home/ThenList';
import MilestoneCard from '@/components/home/MilestoneCard';
import HomeSkeleton from '@/components/home/HomeSkeleton';
import { HomeGrid, HomeDoodle } from '@/components/home/HomeLayout';
import { Greeting, HeroCard, SparkyNote, StatsChips, TrialNote, dateForIndia } from '@/components/home/HomeParts';
import { WidePage } from '@/components/ui/PageColumn';
import type { ThenItem } from '@/lib/student/thenList';

/**
 * Developer story for the Home screen (Notebook look) with fixed sample data:
 * no database, no sign-in. `?v=first` shows a first-day child, `?v=skeleton`
 * the loading skeleton; anything else a child with history.
 */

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

export default function HomeStory({ searchParams }: { searchParams: { v?: string } }) {
  const v = searchParams.v ?? 'full';
  if (v === 'skeleton') return <HomeSkeleton />;
  const first = v === 'first';

  return (
    <WidePage>
      <HomeGrid
        doodle={<HomeDoodle />}
        greeting={<Greeting greeting="Good afternoon" name="Aanya" grade={5} date={dateForIndia(new Date())} />}
        next={
          <HeroCard
            continueTopic={
              first
                ? null
                : {
                    topicId: 'gr5_equations',
                    topicName: 'Equations',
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
            {first ? null : <MilestoneCard title="Weekly Champion!" description="A whole week of practice!" streak={7} />}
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
