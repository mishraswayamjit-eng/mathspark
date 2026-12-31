import type { ReactNode } from 'react';
import Link from 'next/link';
import Sparky from '@/components/Sparky';
import Icon from '@/components/ui/Icon';
import TopicSticker from '@/components/ui/TopicSticker';
import { buttonClass } from '@/components/ui/Button';
import { topicFamily, topicFamilyClasses } from '@/data/topicColors';
import type { HeroView } from '@/components/home/heroView';
import { HERO_SPOTS, heroScene } from '@/components/home/HomeHeroScene';
import { PlaceSign } from '@/components/places/PlaceScene';

// Home's hero in the Adventure look (design/looks/world/home.html `.hero`): the
// next topic shown inside its place, gold Sparky standing in it, a gold "you are
// here" pin, and the card on top. Same words, same one link and the same
// "What to do next" region as the Notebook card (NextUpCard); only the drawing
// differs. Picked by HomeHero, never by a screen.
//
//   phone   the scene on top (170px), the card overlapping its foot, a small
//           Sparky where the place has room (HERO_SPOTS in HomeHeroScene)
//   tab     the same, a taller scene (190px)
//   lap     the scene fills the hero; the card sits in the left half
//
// No hooks: HomeHero (a client part) renders it.

export interface HomeHeroAdventureProps {
  view: HeroView;
  /** The place scene; defaults to heroScene(family). Decoration only. */
  scene?: ReactNode;
  onClick?: () => void;
}

export default function HomeHeroAdventure({ view, scene, onClick }: HomeHeroAdventureProps) {
  // A first-day child has no topic yet: the hero stands in the Number place.
  const family = view.topicId ? topicFamily(view.topicId) : 'number';
  const fam = topicFamilyClasses(family);

  let badge: ReactNode;
  if (view.sparky) {
    badge = (
      <span aria-hidden="true" className="shrink-0 -my-2">
        <Sparky mood="hello" size={48} />
      </span>
    );
  } else if (view.topicId) {
    badge = <TopicSticker topic={view.topicId} size="sm" tilt="none" />;
  } else {
    badge = (
      <span aria-hidden="true" className="shrink-0 grid place-items-center w-11 h-11 rounded-tile bg-action-soft text-ink">
        <Icon name={view.icon} size={26} tone="action" />
      </span>
    );
  }

  return (
    <section aria-label="What to do next" className="w-full">
      <div
        className={`relative overflow-hidden rounded-stage shadow-card ${fam.bgWash} ${fam.scope} lap:grid lap:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lap:min-h-[330px]`}
      >
        {/* The place, the pin and Sparky: pictures only. */}
        <div aria-hidden="true" className="relative h-[170px] tab:h-[190px] lap:absolute lap:inset-0 lap:h-auto">
          {scene ?? heroScene(family)}
          {/* The place's name on a signpost at readable size (the mock-up's `.sign`):
              top left on a phone and tab, clear of Sparky's spots below it; top right
              on a laptop, clear of the card on the left. */}
          <PlaceSign family={family} className="absolute left-4 top-4 lap:left-auto lap:right-6 lap:top-5" />
          <span className="absolute left-[58%] top-[30px] grid place-items-center w-[30px] h-[30px] rounded-full bg-star text-ink ring-4 ring-card shadow-card tab:left-[48%] lap:left-auto lap:right-[300px] lap:top-[70px]">
            <Icon name="star" size={18} tone="none" />
          </span>
          {/* Below lap the whole scene is squeezed into a narrow box and its foot is under
              the card, so a big Sparky would hide the place's landmark (every scene keeps
              it right of centre, about x 534-674 of 800). There he is smaller and stands
              just above the card where that place has room (HERO_SPOTS). */}
          <span className={`absolute ${HERO_SPOTS[family].sparky} lap:hidden`}>
            <Sparky mood="happy" size={60} idle />
          </span>
          <span className="absolute hidden lap:block lap:right-10 lap:bottom-3.5">
            <Sparky mood="happy" size={104} idle />
          </span>
        </div>

        {/* The card: kicker, title, why, one link. */}
        <div className="relative mx-3 -mt-[26px] mb-3 rounded-card bg-card p-5 shadow-card lap:col-start-1 lap:m-7 lap:self-center lap:p-6">
          <div className="flex items-center gap-2.5 mb-2.5 min-h-[44px]">
            {badge}
            <p className={`text-label font-extrabold ${fam.textDeep}`}>Next up for you</p>
          </div>
          <h2 className="font-display text-display text-ink leading-tight [overflow-wrap:anywhere]">{view.title}</h2>
          {view.reason ? <p className="mt-1.5 text-body text-ink-muted leading-snug">{view.reason}</p> : null}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link href={view.href} onClick={onClick} className={buttonClass({ className: 'w-full tab:w-auto tab:px-7' })}>
              {view.buttonLabel}
              <Icon name="arrow-right" size={22} />
            </Link>
            {typeof view.minutes === 'number' && view.minutes > 0 ? (
              <span className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-soft text-label font-bold text-ink-muted">
                <Icon name="clock" size={20} tone="none" />
                About {view.minutes} min
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
