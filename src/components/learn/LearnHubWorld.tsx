import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import Panes from '@/components/ui/Panes';
import Icon from '@/components/ui/Icon';
import { buttonClass } from '@/components/ui/Button';
import TopicList, { FAMILY_TITLE } from '@/components/topics/TopicList';
import TopicListSkeleton from '@/components/topics/TopicListSkeleton';
import { topicFamilyClasses, type TopicFamily } from '@/data/topicColors';
import PlaceScene, { PlaceEmblem } from '@/components/places/PlaceScene';
import SeaMap, { MAP_ORDER } from '@/components/places/SeaMap';
import { LearnSidePane, type LearnHubProps } from '@/components/learn/LearnHubNotebook';
import { learnMap, type LearnMap } from '@/components/learn/learnMap';
import { HerePin } from '@/components/learn/worldArt';
import { withCommas } from '@/lib/livingHub';
import { DEFAULT_LIVING_GRADES, livingOpenTo } from '@/lib/living/grades';

// The Learn tab in the Adventure look (design/looks/world/learn.html). Same data as
// LearnHubNotebook (the grade and the child's progress), same topics, links, words,
// order and test ids: the topic rows ARE the shared topic list (TopicList), so Learn
// and Practise → By topic still list exactly the same topics.
//
//   Phone: a sea map of the topic families, the Living Maths card (LIVING_GRADES, default Grade 5, unless
//     switched off; with the same count line as Notebook), then the
//     topic rows by family, each family under a band with its place; extra practice last.
//   Tablet: the map's islands in one row; the topic rows two to a row.
//   Laptop: as tablet, with Sparky's note and what the dots mean beside it (the very
//     same side pane as Notebook).
//
// The map: each island's label is a link to its family's band further down the page
// (never to a topic page, so the only links to topics are the rows); its tap area
// reaches up over the whole island (art and label are one link, at least 48 by 48px
// at every width: SeaMap sets how far, `--map-reach-up` and `--map-reach-w`). The island of the family
// that holds the topic to do next has the gold "you are here" ring and pin, and its link
// is described by a hidden "Your next topic is here". Labels are the family titles, the
// same words Notebook shows above each family; place names appear only inside the
// pictures (owner decision 10.2). No per-place progress is drawn: Notebook shows none.
//
// Which map: the shared SeaMap (src/components/places/SeaMap.tsx) always draws all five
// places, so it is used when the grade has exam topics in all five families. A grade
// with fewer (Grades 2, 3, 9 …) gets this file's own row of islands, one per family it
// has, so the map never shows a place the list does not.

/** The id of a family's band (the map's islands link to it). */
export function familyAnchor(family: TopicFamily): string {
  return `fam-${family}`;
}

const HERE_NOTE_ID = 'learn-here-note';

/** True when the grade's map has every place the shared sea map draws. */
export function usesSeaMap(map: LearnMap): boolean {
  return MAP_ORDER.every((f) => map.places.some((p) => p.family === f));
}

/**
 * An island's link. The pill is small (it sits between islands); the tap area is an
 * invisible box reaching up over the island above it and as wide as the island
 * (SeaMap's `--map-reach-*`; 48px up and the pill's width plus 24px where those are
 * not set, as in OwnIslands).
 */
function IslandLink({ family, here, reach }: { family: TopicFamily; here: boolean; reach: 'island' | 'none' }) {
  return (
    <a
      href={`#${familyAnchor(family)}`}
      aria-describedby={here ? HERE_NOTE_ID : undefined}
      className={`relative inline-block rounded-full px-2.5 py-0.5 text-caption leading-tight tab:text-label tab:leading-tight font-extrabold shadow-card ${
        reach === 'island'
          ? "before:content-[''] before:absolute before:left-1/2 before:-translate-x-1/2 before:w-[max(calc(100%_+_24px),var(--map-reach-w,0px))] before:top-[calc(-1*var(--map-reach-up,48px))] before:-bottom-2 before:rounded-control"
          : ''
      } ${here ? 'bg-sparky text-ink' : 'bg-card text-[color:var(--t-deep)]'} ${topicFamilyClasses(family).scope}`}
    >
      {FAMILY_TITLE[family]}
    </a>
  );
}

function SharedSeaMap({ map }: { map: LearnMap }) {
  const labels: Partial<Record<TopicFamily, JSX.Element>> = {};
  for (const p of map.places) {
    labels[p.family] = <IslandLink family={p.family} here={p.family === map.current} reach="island" />;
  }
  return <SeaMap current={map.current} labels={labels} />;
}

/** The map for a grade without all five places: only its own families, in list order. */
function OwnIslands({ map }: { map: LearnMap }) {
  return (
    <div className="rounded-card overflow-hidden bg-strong-soft px-3 pt-4 pb-3 tab:px-5 tab:pt-5">
      <ul className="flex flex-wrap justify-center gap-y-2">
        {map.places.map((place) => {
          const here = place.family === map.current;
          return (
            <li key={place.family} className="w-1/3 min-w-0 tab:w-auto tab:flex-1 flex flex-col items-center gap-1">
              <span className={`relative block w-full max-w-[140px] aspect-square${here ? ' here-ring' : ''}`}>
                <PlaceScene family={place.family} variant="thumb" className="rounded-full" />
                {here ? (
                  <HerePin className="absolute left-1/2 -top-2 -translate-x-1/2 w-[30px] h-[38px]" />
                ) : null}
              </span>
              <IslandLink family={place.family} here={here} reach="island" />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function LearnMapNav({ grade, progress }: { grade: number } & Pick<LearnHubProps, 'progress'>) {
  const map = learnMap(grade, progress);
  if (map.places.length === 0) return null;
  return (
    <nav aria-label="Topic families" data-testid="learn-map" className="relative">
      {usesSeaMap(map) ? <SharedSeaMap map={map} /> : <OwnIslands map={map} />}
      {map.current ? (
        <p id={HERE_NOTE_ID} className="sr-only">
          Your next topic is here
        </p>
      ) : null}
    </nav>
  );
}

/** A family's heading in the topic list: its place as a strip, the title in a pill. */
function FamilyBand({ family }: { family: TopicFamily }) {
  return (
    <div
      id={familyAnchor(family)}
      className="relative flex items-center min-h-[80px] rounded-card overflow-hidden bg-[color:var(--t-wash)] scroll-mt-24"
    >
      <span className="absolute inset-0" aria-hidden="true">
        <PlaceScene family={family} variant="band" />
      </span>
      <h3 className="relative ml-3 inline-flex items-center gap-2.5 rounded-full bg-card py-1.5 pl-1.5 pr-4 font-display text-title text-ink shadow-card">
        <PlaceEmblem family={family} size={36} />
        {FAMILY_TITLE[family]}
      </h3>
    </div>
  );
}

function LivingMathsCard({ served }: { served: number }) {
  return (
    <Link
      href="/learn/living"
      data-testid="learn-living"
      className="flex items-center gap-3.5 min-h-[48px] rounded-card bg-night p-4 text-white shadow-hard active:scale-[0.98] transition-transform"
    >
      <span
        className="w-[52px] h-[52px] rounded-control bg-sparky text-night grid place-items-center shrink-0 ui-edge [--btn-edge:var(--color-sparky-edge)] [--icon-fill:currentColor]"
        aria-hidden="true"
      >
        <Icon name="sparkle" size={28} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-display text-title">Living Maths</span>
        <span className="block text-label text-night-muted">Watch the maths move, one step at a time</span>
        <span className="block text-caption font-bold text-night-muted mt-0.5" data-testid="learn-living-count">
          {withCommas(served)} questions with an animated explanation
        </span>
      </span>
      <span className={`${buttonClass({ variant: 'reward' })} shrink-0 px-4`}>
        Watch <Icon name="arrow-right" size={18} />
      </span>
    </Link>
  );
}

export default function LearnHubWorld({ grade, progress, progressStatus, livingServed, livingGrades = DEFAULT_LIVING_GRADES }: LearnHubProps) {
  return (
    <WidePage className="relative max-w-[1240px] min-h-screen pb-24 tab:pb-12">
      <PageHeader title="Learn" subtitle="Pick a topic and see how far you are" avatar />

      <div className="px-4 pt-5 tab:pt-1">
        <Panes
          main={
            <div className="space-y-6">
              {grade !== null ? (
                <LearnMapNav grade={grade} progress={progress} />
              ) : (
                <div className="aspect-[600/480] tab:aspect-[1000/300] rounded-card bg-strong-soft motion-safe:animate-pulse" aria-hidden="true" />
              )}
              {/* Living Maths for the grades in LIVING_GRADES (default Grade 5); none when switched off. */}
              {livingOpenTo(grade, livingGrades) && typeof livingServed === 'number' && livingServed > 0 ? <LivingMathsCard served={livingServed} /> : null}
              {grade !== null ? (
                <TopicList
                  grade={grade}
                  from="learn"
                  progress={progress}
                  progressStatus={progressStatus}
                  familyHeading={(family) => <FamilyBand family={family} />}
                />
              ) : (
                <TopicListSkeleton />
              )}
            </div>
          }
          side={grade !== null ? <LearnSidePane grade={grade} progress={progress} /> : undefined}
          tab="minmax(0,1fr)"
          lap={grade !== null ? 'minmax(0,1fr) 320px' : 'minmax(0,1fr)'}
        />
      </div>
    </WidePage>
  );
}
