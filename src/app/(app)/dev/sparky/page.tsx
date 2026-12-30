import type { ReactNode } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import Sparky from '@/components/Sparky';
import { SPARKY_DRESSES, SPARKY_FACES, type SparkyDress } from '@/components/sparkyMoods';

/**
 * Sparky's story page: all six faces at every size band, on light and on the
 * night-blue navigation background. Needs no database and no sign-in.
 * The first two blocks follow the page's look (the nearest data-look); the rest
 * force each dress with the `look` prop, so both can be compared side by side.
 * Closed in production unless unlocked (the /dev layout).
 */

// Each detail band and its edges: tiny under 40, small 40 to 63, full 64 and up.
const SIZES = [24, 32, 40, 56, 64, 96, 120] as const;

// The night-blue of the Adventure rail (design/looks/world/tokens.md, accent.night).
const NIGHT = 'bg-[#172042]';

function Block({ id, title, note, children }: { id: string; title: string; note: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div>
        <h2 id={id} className="font-display text-heading text-ink">{title}</h2>
        <p className="text-label text-ink-muted max-w-[70ch]">{note}</p>
      </div>
      {children}
    </section>
  );
}

const DRESS_NAME: Record<SparkyDress, string> = { notebook: 'Notebook', world: 'Adventure (world)' };

function FaceGrid({ look }: { look?: SparkyDress }) {
  return (
    <div className="space-y-4">
      {SPARKY_FACES.map((face) => (
        <div key={face} className="flex flex-wrap items-end gap-3">
          <span className="text-label w-24 shrink-0 self-center">{face}</span>
          {SIZES.map((s) => (
            <Sparky key={s} mood={face} size={s} look={look} />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function SparkyStoryPage() {
  return (
    <WidePage>
      <PageHeader title="Sparky" subtitle="Six faces, every size, light and night" />
      <div className="space-y-8 pb-24">
        <div id="follows-look" className="space-y-8">
          <Block id="light" title="On paper and card" note={`Sizes ${SIZES.join(', ')}. Follows the page's look.`}>
            <div className="rounded-card bg-card p-4 text-ink">
              <FaceGrid />
            </div>
          </Block>
          <Block
            id="night"
            title="On night blue"
            note="The rail, sidebar and chat header. A night surface sets --sparky-line to white so his arms, legs and antenna read."
          >
            <div className={`rounded-card ${NIGHT} p-4 text-white [--sparky-line:white]`}>
              <FaceGrid />
            </div>
          </Block>
        </div>
        {SPARKY_DRESSES.map((dress) => (
          <div key={dress} id={`dress-${dress}`} className="space-y-8">
            <Block id={`${dress}-light`} title={`${DRESS_NAME[dress]}, on card`} note={`Forced with look="${dress}", whatever the page's look.`}>
              <div className="rounded-card bg-card p-4 text-ink">
                <FaceGrid look={dress} />
              </div>
            </Block>
            <Block id={`${dress}-night`} title={`${DRESS_NAME[dress]}, on night blue`} note="With --sparky-line set to white.">
              <div className={`rounded-card ${NIGHT} p-4 text-white [--sparky-line:white]`}>
                <FaceGrid look={dress} />
              </div>
            </Block>
          </div>
        ))}
        <Block id="idle" title="Idle" note="Wobble in Notebook, bob in Adventure. Still under reduced motion.">
          <div className="rounded-card bg-card p-4 flex flex-wrap items-end gap-6">
            <Sparky mood="hello" size={96} idle />
            <Sparky mood="hello" size={96} idle look="notebook" />
            <Sparky mood="hello" size={96} idle look="world" />
          </div>
        </Block>
      </div>
    </WidePage>
  );
}
