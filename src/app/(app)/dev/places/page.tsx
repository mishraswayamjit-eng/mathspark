import type { ReactNode } from 'react';
import { WidePage } from '@/components/ui/PageColumn';
import PlaceScene, { PlaceEmblem, PLACE_NAMES } from '@/components/places/PlaceScene';
import SeaMap, { MAP_ORDER } from '@/components/places/SeaMap';
import { FAMILY_TITLE, TOPIC_FAMILIES } from '@/data/topicColors';

/**
 * Developer story page for the Adventure look's places (src/components/places):
 * every place in every variant, the six emblems, the fallback and the sea map,
 * on warm paper and on night blue. Needs no database and no sign-in. The page
 * forces the Adventure look on its own content (data-look), whatever the app
 * shell wears. Closed in production unless unlocked (the /dev layout).
 */

function Section({ title, children, night = false }: { title: string; children: ReactNode; night?: boolean }) {
  return (
    <section className={`space-y-3 rounded-card p-4 ${night ? 'bg-night text-white' : 'bg-canvas text-ink'}`}>
      <h2 className="font-display text-heading">{title}</h2>
      {children}
    </section>
  );
}

function Caption({ children, night = false }: { children: ReactNode; night?: boolean }) {
  return <p className={`text-caption ${night ? 'text-night-muted' : 'text-ink-muted'}`}>{children}</p>;
}

function Chip({ children, on = false }: { children: ReactNode; on?: boolean }) {
  return (
    <span className={`inline-block rounded-pill px-3 py-1 font-display text-caption shadow-card ${on ? 'bg-star text-ink' : 'bg-card text-ink'}`}>
      {children}
    </span>
  );
}

const PROGRESS = { number: 0.8, algebra: 0.55, parts: 1, comparing: 0.3, shape: 0 } as const;

export default function PlacesStoryPage() {
  return (
    <WidePage>
      <div data-look="world" className="min-h-screen space-y-6 bg-canvas px-4 py-6 text-ink" data-testid="places-story">
        <header className="space-y-1">
          <h1 className="font-display text-display">Places</h1>
          <p className="text-body text-ink-muted">
            The Adventure look&apos;s five places, drawn from each family&apos;s maths. Place names appear only on the signpost inside the hero picture.
          </p>
        </header>

        {TOPIC_FAMILIES.map((fam) => (
          <Section key={fam} title={`${FAMILY_TITLE[fam]}: ${PLACE_NAMES[fam]}`}>
            <div className="grid gap-4 lap:grid-cols-[minmax(0,740px)_minmax(0,1fr)]" data-testid={`place-${fam}`}>
              <div className="space-y-1">
                <div className="relative aspect-[740/380] w-full overflow-hidden rounded-card shadow-card">
                  <PlaceScene family={fam} variant="hero" idle />
                </div>
                <Caption>hero, laptop crop (740 × 380)</Caption>
              </div>
              <div className="space-y-4">
                <div className="space-y-1">
                  <div className="h-[170px] w-full max-w-[390px] overflow-hidden rounded-card shadow-card">
                    <PlaceScene family={fam} variant="hero" />
                  </div>
                  <Caption>hero, phone crop (390 × 170)</Caption>
                </div>
                <div className="flex flex-wrap items-end gap-4">
                  <div className="space-y-1">
                    <div className="h-[120px] w-[280px] overflow-hidden rounded-card bg-card shadow-card">
                      <PlaceScene family={fam} variant="card" />
                    </div>
                    <Caption>card</Caption>
                  </div>
                  <div className="space-y-1">
                    <div className="h-[96px] w-[96px] overflow-hidden rounded-tile shadow-card">
                      <PlaceScene family={fam} variant="thumb" />
                    </div>
                    <Caption>thumb 96</Caption>
                  </div>
                  <div className="space-y-1">
                    <div className="h-[56px] w-[56px] overflow-hidden rounded-tile shadow-card">
                      <PlaceScene family={fam} variant="thumb" />
                    </div>
                    <Caption>56</Caption>
                  </div>
                  <div className="flex items-end gap-2">
                    <PlaceEmblem family={fam} size={64} />
                    <PlaceEmblem family={fam} size={40} />
                    <PlaceEmblem family={fam} size={24} />
                  </div>
                </div>
              </div>
            </div>
            <div className="space-y-1">
              <div className="relative h-[76px] w-full overflow-hidden rounded-card">
                <PlaceScene family={fam} variant="band" />
                <span className="absolute left-3 top-1/2 -translate-y-1/2">
                  <Chip>{FAMILY_TITLE[fam]}</Chip>
                </span>
              </div>
              <Caption>band (a family heading strip; the chip is the caller&apos;s)</Caption>
            </div>
          </Section>
        ))}

        <Section title="All five side by side">
          <div className="grid grid-cols-2 gap-3 tab:grid-cols-5">
            {TOPIC_FAMILIES.map((fam) => (
              <div key={fam} className="h-[110px] overflow-hidden rounded-card shadow-card">
                <PlaceScene family={fam} variant="card" />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            {TOPIC_FAMILIES.map((fam) => (
              <div key={fam} className="h-[64px] w-[64px] overflow-hidden rounded-tile shadow-card">
                <PlaceScene family={fam} variant="thumb" />
              </div>
            ))}
          </div>
        </Section>

        <Section title="Emblems (five families, the IPM Summit for tests, and the fallback)">
          <div className="flex flex-wrap items-end gap-4">
            {[...TOPIC_FAMILIES, 'tests', 'later'].map((fam) => (
              <div key={fam} className="space-y-1 text-center">
                <PlaceEmblem family={fam} size={56} />
                <Caption>{fam}</Caption>
              </div>
            ))}
          </div>
        </Section>

        <Section title="On night blue" night>
          <div className="flex flex-wrap items-end gap-4">
            {[...TOPIC_FAMILIES, 'tests'].map((fam) => (
              <PlaceEmblem key={fam} family={fam} size={48} />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 tab:grid-cols-5">
            {TOPIC_FAMILIES.map((fam) => (
              <div key={fam} className="h-[110px] overflow-hidden rounded-card">
                <PlaceScene family={fam} variant="card" />
              </div>
            ))}
          </div>
          <div className="max-w-[700px]">
            <SeaMap current="algebra" progress={PROGRESS} />
          </div>
          <Caption night>Cards, emblems and the map beside the night-blue navigation.</Caption>
        </Section>

        <Section title="Fallback (no scene): the tests summit and an unknown family">
          <div className="flex flex-wrap items-end gap-4">
            <div className="h-[120px] w-[280px] overflow-hidden rounded-card shadow-card">
              <PlaceScene family="tests" variant="card" />
            </div>
            <div className="h-[96px] w-[96px] overflow-hidden rounded-tile shadow-card">
              <PlaceScene family="tests" variant="thumb" />
            </div>
            <div className="h-[120px] w-[280px] overflow-hidden rounded-card shadow-card">
              <PlaceScene family="later" variant="card" />
            </div>
            <div className="relative h-[76px] w-full max-w-[700px] overflow-hidden rounded-card">
              <PlaceScene family="tests" variant="band" />
            </div>
          </div>
        </Section>

        <Section title="Sea map">
          <div className="grid gap-6 lap:grid-cols-[358px_minmax(0,1fr)]">
            <div className="space-y-1">
              <div className="w-full max-w-[358px]">
                <SeaMap
                  current="algebra"
                  progress={PROGRESS}
                  idle
                  labels={Object.fromEntries(MAP_ORDER.map((f) => [f, <Chip key={f} on={f === 'algebra'}>{FAMILY_TITLE[f]}</Chip>]))}
                />
              </div>
              <Caption>358 wide (a phone): three over two</Caption>
            </div>
            <div className="space-y-1">
              <SeaMap
                current="algebra"
                progress={PROGRESS}
                idle
                labels={Object.fromEntries(MAP_ORDER.map((f) => [f, <Chip key={f} on={f === 'algebra'}>{FAMILY_TITLE[f]}</Chip>]))}
              />
              <Caption>full width: five in a row from 560px</Caption>
            </div>
          </div>
          <div className="max-w-[320px] space-y-1">
            <SeaMap current="shape" />
            <Caption>320 wide, no labels, no progress</Caption>
          </div>
        </Section>
      </div>
    </WidePage>
  );
}
