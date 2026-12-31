import type { ReactNode } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import Panes from '@/components/ui/Panes';
import Icon from '@/components/ui/Icon';
import { buttonClass } from '@/components/ui/Button';
import TopicList, { FAMILY_TITLE } from '@/components/topics/TopicList';
import TopicListSkeleton from '@/components/topics/TopicListSkeleton';
import { topicFamilyClasses, type TopicFamily } from '@/data/topicColors';
import { LearnSidePane, type LearnHubProps } from '@/components/learn/LearnHubNotebook';
import { learnMap } from '@/components/learn/learnMap';
import { FamilyEmblem, HerePin, IslandArt, PlaceArt, SeaMapArt } from '@/components/learn/worldArt';

// The Learn tab in the Adventure look (design/looks/world/learn.html). Same data as
// LearnHubNotebook (the grade and the child's progress), same topics, links, words,
// order and test ids: the topic rows ARE the shared topic list (TopicList), so Learn
// and Practise → By topic still list exactly the same topics.
//
//   Phone: a sea map of the topic families (three islands, then two), the Living Maths
//     card (Grade 5), then the topic rows by family, each family under a band with its
//     place; extra practice last.
//   Tablet: the map's islands in one row, alternately raised and lowered on the route;
//     the topic rows two to a row.
//   Laptop: as tablet, with Sparky's note and what the dots mean beside it (the very
//     same side pane as Notebook).
//
// The map: each island is a link to its family's band further down the page (never to
// a topic page, so the only links to topics are the rows). The island of the family
// that holds the topic to do next wears the gold "you are here" pin. Islands are named
// with the family titles, the same words Notebook shows above each family; place names
// appear only inside the pictures (owner decision 10.2).
//
// Slots (decoration, all aria-hidden): `islands`, `bands`, `emblems`, `seaMap`. Each
// defaults to the pictures in ./worldArt.tsx, which is where the real place art is wired.

export interface LearnHubWorldSlots {
  /** The island drawn for each family on the map. */
  islands?: Partial<Record<TopicFamily, ReactNode>>;
  /** The scene strip at the end of each family's band. */
  bands?: Partial<Record<TopicFamily, ReactNode>>;
  /** The emblem in each family's band title. */
  emblems?: Partial<Record<TopicFamily, ReactNode>>;
  /** The sea behind the islands (absolutely positioned over the whole map). */
  seaMap?: ReactNode;
}

/** The emblem disc's colours: the family's tint face with its deep colour. */
const EMBLEM_DISC: Readonly<Record<TopicFamily, string>> = {
  parts: 'bg-topic-parts-tint text-topic-parts-deep',
  algebra: 'bg-topic-algebra-tint text-topic-algebra-deep',
  number: 'bg-topic-number-tint text-topic-number-deep',
  comparing: 'bg-topic-comparing-tint text-topic-comparing-deep',
  shape: 'bg-topic-shape-tint text-topic-shape-deep',
};

/** The id of a family's band (the map's islands link to it). */
export function familyAnchor(family: TopicFamily): string {
  return `fam-${family}`;
}

const HERE_NOTE_ID = 'learn-here-note';

function SeaMap({
  grade,
  progress,
  islands,
  seaMap,
}: Pick<LearnHubProps, 'progress'> & { grade: number } & Pick<LearnHubWorldSlots, 'islands' | 'seaMap'>) {
  const map = learnMap(grade, progress);
  if (map.places.length === 0) return null;
  const pct: Partial<Record<TopicFamily, number>> = {};
  for (const p of map.places) if (p.pct !== null) pct[p.family] = p.pct;

  return (
    <nav
      aria-label="Topic families"
      data-testid="learn-map"
      className="relative overflow-hidden rounded-stage bg-strong-soft shadow-card px-3 pt-4 pb-3 tab:px-5 tab:pt-5 tab:pb-4"
    >
      {seaMap ?? <SeaMapArt current={map.current} progress={pct} />}
      <ul className="relative flex flex-wrap justify-center gap-y-1 tab:flex-nowrap tab:pb-9">
        {map.places.map((place, i) => {
          const here = place.family === map.current;
          return (
            <li
              key={place.family}
              className={`${topicFamilyClasses(place.family).scope} w-1/3 min-w-0 tab:w-auto tab:flex-1 ${
                i % 2 === 1 ? 'tab:translate-y-[34px]' : ''
              }`}
            >
              <a
                href={`#${familyAnchor(place.family)}`}
                aria-describedby={here ? HERE_NOTE_ID : undefined}
                className="flex flex-col items-center gap-0.5 min-h-[48px] px-0.5 pt-1 pb-1.5 rounded-control text-center hover:bg-card/40"
              >
                <span className="relative block w-full max-w-[170px]">
                  {islands?.[place.family] ?? <IslandArt family={place.family} className="block w-full h-auto" />}
                  {here ? (
                    <HerePin className="absolute left-1/2 -top-2.5 -translate-x-1/2 w-[30px] h-[38px] tab:w-[34px] tab:h-[42px]" />
                  ) : null}
                </span>
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-caption tab:text-label font-extrabold shadow-card ${
                    here ? 'bg-sparky text-ink' : 'bg-card text-[color:var(--t-deep)]'
                  }`}
                >
                  {FAMILY_TITLE[place.family]}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      {map.current ? (
        <p id={HERE_NOTE_ID} className="sr-only">
          Your next topic is here
        </p>
      ) : null}
    </nav>
  );
}

/** A family's heading in the topic list: a band in its wash with the place at the end. */
function FamilyBand({
  family,
  band,
  emblem,
}: {
  family: TopicFamily;
  band?: ReactNode;
  emblem?: ReactNode;
}) {
  return (
    <div
      id={familyAnchor(family)}
      className="relative flex items-center min-h-[80px] rounded-card overflow-hidden bg-[color:var(--t-wash)] scroll-mt-24"
    >
      <span
        className="absolute right-0 inset-y-0 w-[min(46%,260px)] [-webkit-mask-image:linear-gradient(90deg,transparent,black_40%)] [mask-image:linear-gradient(90deg,transparent,black_40%)]"
        aria-hidden="true"
      >
        {band ?? <PlaceArt family={family} variant="thumb" />}
      </span>
      <h3 className="relative ml-3 inline-flex items-center gap-2.5 rounded-full bg-card py-1.5 pl-1.5 pr-4 font-display text-title text-ink shadow-card">
        <span className={`w-9 h-9 rounded-full grid place-items-center shrink-0 ${EMBLEM_DISC[family]}`} aria-hidden="true">
          {emblem ?? <FamilyEmblem family={family} size={22} />}
        </span>
        {FAMILY_TITLE[family]}
      </h3>
    </div>
  );
}

function LivingMathsCard() {
  return (
    <Link
      href="/learn/living"
      data-testid="learn-living"
      className="flex items-center gap-3.5 min-h-[48px] rounded-card bg-night p-4 text-white shadow-hard [--focus-ring:var(--color-focus-ring-dark)] active:scale-[0.98] transition-transform"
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
      </span>
      <span className={`${buttonClass({ variant: 'reward' })} shrink-0 px-4`}>
        Watch <Icon name="arrow-right" size={18} />
      </span>
    </Link>
  );
}

export default function LearnHubWorld({
  grade,
  progress,
  islands,
  bands,
  emblems,
  seaMap,
}: LearnHubProps & LearnHubWorldSlots) {
  return (
    <WidePage className="relative max-w-[1240px] min-h-screen pb-24 tab:pb-12">
      <PageHeader title="Learn" subtitle="Pick a topic and see how far you are" avatar />

      <div className="px-4 pt-5 tab:pt-1">
        <Panes
          main={
            <div className="space-y-6">
              {grade !== null ? (
                <SeaMap grade={grade} progress={progress} islands={islands} seaMap={seaMap} />
              ) : (
                <div className="h-[180px] rounded-stage bg-strong-soft motion-safe:animate-pulse" aria-hidden="true" />
              )}
              {/* Living Maths lessons exist for Grade 5 only, for now. */}
              {grade === 5 ? <LivingMathsCard /> : null}
              {grade !== null ? (
                <TopicList
                  grade={grade}
                  from="learn"
                  progress={progress}
                  familyHeading={(family) => (
                    <FamilyBand family={family} band={bands?.[family]} emblem={emblems?.[family]} />
                  )}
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
