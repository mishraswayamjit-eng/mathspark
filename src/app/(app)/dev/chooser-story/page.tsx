'use client';

import { useState } from 'react';
import { WidePage } from '@/components/ui/PageColumn';
import LookChooser from '@/components/look/LookChooser';
import LookNoteCard from '@/components/look/LookNoteCard';
import LookRow from '@/components/look/LookRow';
import SidebarLookSwitch from '@/components/look/SidebarLookSwitch';
import { useLook } from '@/lib/look/LookProvider';
import { LOOK_NAMES } from '@/lib/look/looks';

/**
 * Developer story for the look chooser (src/components/look/): no database, no
 * sign-in. Shows the chooser as at sign-up (`fresh`: nothing pre-selected), the
 * one-time Home note, the Profile "Look" row and the laptop sidebar switch
 * (shown here at every width). Closed in production unless unlocked (the /dev layout).
 *
 * The chooser, the note, the row and the switch only do something with
 * LOOK_CHOOSER on (the default; start the dev server with LOOK_CHOOSER=off to see
 * it off). With it off the
 * row and the switch draw nothing (as in the app) and a tap on a card changes
 * nothing; the page says which. `?part=chooser` shows the chooser alone.
 */
export default function ChooserStory({ searchParams }: { searchParams: { part?: string } }) {
  const { look, chooserOn, chosen } = useLook();
  const [carried, setCarried] = useState(false);
  const alone = searchParams?.part === 'chooser';

  return (
    <WidePage>
      <div className="px-4 pt-6 pb-16 tab:px-0 max-w-[1080px] space-y-10">
        <div>
          <LookChooser fresh headingLevel={1} onCarryOn={() => setCarried(true)} />
          {carried ? (
            <p className="mt-3 text-center text-label text-ink-muted" data-testid="carried">
              Carry on was tapped (at sign-up this goes Home).
            </p>
          ) : null}
        </div>

        {alone ? null : (
          <section aria-labelledby="also-h" className="rounded-stage border-2 border-dashed border-line-strong p-4 tab:p-6 space-y-6">
            <div>
              <h2 id="also-h" className="font-display text-title text-ink">Where else the choice appears</h2>
              <p className="text-label text-ink-muted" data-testid="chooser-state">
                LOOK_CHOOSER is {chooserOn ? 'on' : 'off'}. Look: {LOOK_NAMES[look]}. Chosen on this device:{' '}
                {chosen ? 'yes' : 'no'}.
              </p>
            </div>

            <div className="grid gap-6 lap:grid-cols-[1.2fr_1fr_0.8fr]">
              <div className="space-y-2">
                <h3 className="text-label font-extrabold text-ink-muted">Home, once, until a look is chosen</h3>
                <LookNoteCard />
              </div>
              <div className="space-y-2">
                <h3 className="text-label font-extrabold text-ink-muted">Profile, any time</h3>
                <LookRow />
                {chooserOn ? null : <p className="text-label text-ink-muted">(Hidden: the switch is off.)</p>}
              </div>
              <div className="space-y-2">
                <h3 className="text-label font-extrabold text-ink-muted">Laptop sidebar, under the child&apos;s card</h3>
                <div className="rounded-card bg-night p-3 max-w-[232px]">
                  <SidebarLookSwitch always />
                  {chooserOn ? null : <p className="text-label text-white/80">(Hidden: the switch is off.)</p>}
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </WidePage>
  );
}
