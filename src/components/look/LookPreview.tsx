import Sparky from '@/components/Sparky';
import Icon from '@/components/ui/Icon';
import MasteryDots from '@/components/ui/MasteryDots';
import TopicSticker from '@/components/ui/TopicSticker';
import { buttonClass } from '@/components/ui/Button';
import { cardClass } from '@/components/ui/Card';
import { topicFamilyClasses } from '@/data/topicColors';
import { HeroScenePlaceholder } from '@/components/home/HomeHeroScene';
import type { Look } from '@/lib/look/looks';

// The small live preview on each chooser card (design/looks/world/chooser.html
// `.prev`): Sparky in that look's dress, a topic card ("Next up for you",
// Equations, the mastery dots) and a button, drawn by the real parts inside a
// `data-look` wrapper, so the preview always wears its own look whatever the
// screen around it wears. Pictures only (aria-hidden), no maths answer, nothing
// to tap: the whole card is the button.

const ALGEBRA = topicFamilyClasses('algebra');
const TOPIC = 'gr5_equations';

export default function LookPreview({ look }: { look: Look }) {
  return look === 'world' ? <AdventurePreview /> : <NotebookPreview />;
}

function NotebookPreview() {
  return (
    <span
      data-look="notebook"
      aria-hidden="true"
      className="relative block h-[250px] tab:h-[280px] overflow-hidden rounded-card bg-paper p-[18px] text-left"
    >
      <span className={`${cardClass({ pop: true, tape: true, pad: 'none' })} block relative w-[min(240px,72%)] p-3.5`}>
        <TopicSticker topic={TOPIC} size="sm" className="absolute -top-3.5 -left-2.5" />
        <span className={`block ml-10 text-caption font-extrabold ${ALGEBRA.textDeep}`}>Next up for you</span>
        <span className="block mt-2.5 mb-2 font-display text-title text-ink leading-tight">Equations</span>
        <span className="block mb-3">
          <MasteryDots band="getting_there" topic={TOPIC} label={false} />
        </span>
        <span className={buttonClass({ className: 'pointer-events-none' })}>
          Let&apos;s go
          <Icon name="arrow-right" size={20} />
        </span>
      </span>
      <span className="note hidden lap:block absolute right-4 top-4 w-[120px] rotate-[3deg] px-3 pt-3 pb-3 text-label font-bold leading-snug">
        Little and often wins!
      </span>
      <span className="absolute right-3 bottom-2">
        <Sparky mood="hello" size={84} look="notebook" />
      </span>
    </span>
  );
}

function AdventurePreview() {
  return (
    <span
      data-look="world"
      aria-hidden="true"
      className={`relative block h-[250px] tab:h-[280px] overflow-hidden rounded-card ${ALGEBRA.bgWash} text-left`}
    >
      <span className="absolute inset-x-0 top-0 h-[150px]">
        <HeroScenePlaceholder family="algebra" />
      </span>
      <span className="absolute left-4 bottom-4 block w-[min(240px,70%)] rounded-card bg-card p-3.5 shadow-card">
        <span className={`flex items-center gap-2 text-caption font-extrabold ${ALGEBRA.textDeep}`}>
          <TopicSticker topic={TOPIC} size="sm" tilt="none" />
          Next up for you
        </span>
        <span className="block my-2 font-display text-title text-ink leading-tight">Equations</span>
        <span className="block mb-3">
          <MasteryDots band="getting_there" topic={TOPIC} label={false} />
        </span>
        <span className={buttonClass({ className: 'pointer-events-none' })}>
          Let&apos;s go
          <Icon name="arrow-right" size={20} />
        </span>
      </span>
      <span className="absolute right-3.5 bottom-2.5">
        <Sparky mood="hello" size={84} look="world" />
      </span>
    </span>
  );
}
