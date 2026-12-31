'use client';

import type { ReactNode } from 'react';
import { ShellChrome, shellVars } from '@/components/shell/AppShell';
import { StudentPreview } from '@/components/shell/StudentProvider';
import { SparkyFab } from '@/components/SparkyWidget';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import ActionBar from '@/components/ui/ActionBar';
import Button from '@/components/ui/Button';
import type { TabHref } from '@/lib/navVisibility';
import type { StudentBootstrap } from '@/lib/student/types';

/**
 * Developer check page: the app shell's states, each drawn in both looks side by
 * side (src/components/shell/AppShell.tsx ShellChrome, BottomNav, PageHeader,
 * ActionBar, the floating Ask Sparky button). Needs no database and no sign-in: a
 * made-up child is shown to the shell parts. Look at it at 390, 820, 1180 and 1440.
 *
 * Each frame is a small screen: `transform` makes it the containing block of the
 * shell's fixed parts (rail, tab bar, ActionBar, the floating button), so they sit
 * inside the frame. The breakpoints are still the window's, so at 1440 the frames
 * show the laptop sidebar, at 820 the rail and at 390 the phone tabs.
 *
 *   Browsing        Today lit, the child's card, Sparky's tip, the floating button (phone)
 *   In a session    focus mode: the rail stays narrow, no phone tabs, an ActionBar
 *   Chrome hidden   no navigation at any width (front door, running tests)
 */

const CHILD: StudentBootstrap = {
  id: 'preview-child',
  name: 'Aanya',
  grade: 5,
  avatarColor: 'var(--color-topic-comparing)',
  totalXP: 1240,
  leagueTier: 2,
};

const LOOKS = [
  { look: 'notebook', name: 'Notebook' },
  { look: 'world', name: 'Adventure' },
] as const;

function Placeholder({ label, note }: { label: string; note?: string }) {
  return (
    <div className="rounded-card border-2 border-dashed border-ink-muted bg-card p-4 min-h-[110px]">
      <p className="font-display text-title text-ink">{label}</p>
      {note ? <p className="text-label text-ink-muted mt-1">{note}</p> : null}
    </div>
  );
}

function Frame({
  look,
  bare = false,
  focus = false,
  phoneTabsHidden = false,
  current = null,
  fab = false,
  children,
}: {
  look: string;
  bare?: boolean;
  focus?: boolean;
  phoneTabsHidden?: boolean;
  current?: TabHref | null;
  fab?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      data-look={look}
      className={`relative h-[640px] overflow-hidden rounded-card border-2 border-line [transform:translateZ(0)] ${shellVars(bare, focus, phoneTabsHidden)}`}
    >
      <div className="h-full overflow-y-auto">
        <ShellChrome bare={bare} focus={focus} phoneTabsHidden={phoneTabsHidden} preview={{ current }}>
          {children}
        </ShellChrome>
      </div>
      {fab ? (
        <>
          <span data-sparky-fab="" hidden />
          <SparkyFab onOpen={() => undefined} />
        </>
      ) : null}
    </div>
  );
}

function State({ title, note, frame }: { title: string; note: string; frame: (look: string) => ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-display text-heading text-ink">{title}</h2>
        <p className="text-label text-ink-muted">{note}</p>
      </div>
      <div className="space-y-4">
        {LOOKS.map(({ look, name }) => (
          <div key={look} className="space-y-1">
            <p className="text-label font-extrabold text-ink">{name}</p>
            {frame(look)}
          </div>
        ))}
      </div>
    </section>
  );
}

export default function ShellStatesPage() {
  return (
    <WidePage className="min-h-screen bg-paper">
      <PageHeader title="Shell states" subtitle="Browsing, in a session, chrome hidden: both looks" backHref="/dev/shell" />

      <StudentPreview student={CHILD}>
        <div className="px-4 tab:px-0 pt-5 pb-8 space-y-10">
          <State
            title="Browsing"
            note="Today lit. Phone: the tab bar and the floating Ask Sparky button. From 700: the rail. From 1360: the sidebar with Sparky's tip and the child's card."
            frame={(look) => (
              <Frame look={look} current="/home" fab>
                <WidePage>
                  <PageHeader title="Good afternoon, Aanya!" subtitle="Grade 5" avatar />
                  <div className="px-4 tab:px-0 pt-4 space-y-3">
                    <Placeholder label="Next up for you" note="The page on the paper beside the navigation." />
                    <Placeholder label="Then" />
                    <Placeholder label="More of the page" />
                  </div>
                </WidePage>
              </Frame>
            )}
          />

          <State
            title="In a session (focus mode)"
            note="Learn lit. Phone: no tabs, the ActionBar at the bottom. From 700: the rail. From 1360: the rail stays narrow so the maths gets the width."
            frame={(look) => (
              <Frame look={look} focus phoneTabsHidden current="/learn">
                <WidePage>
                  <PageHeader title="Equations" subtitle="Question 3 of 10" backHref="/dev/shell/states" backLabel="Leave the session" />
                  <div className="px-4 tab:px-0 pt-4 space-y-3">
                    <Placeholder label="The question" note="The stage card." />
                    <ActionBar aria-label="Question actions">
                      <Button variant="secondary">Hint</Button>
                      <Button className="flex-1 tab:flex-none">Check</Button>
                    </ActionBar>
                  </div>
                </WidePage>
              </Frame>
            )}
          />

          <State
            title="Chrome hidden"
            note="No navigation at any width (the front door, sign-in, a running test). The header lines up with the page's own column."
            frame={(look) => (
              <Frame look={look} bare phoneTabsHidden>
                <PageHeader title="Your results" backHref="/dev/shell/states" column="max-w-[1240px]" />
                <div className="px-4 tab:px-8 lap:px-12">
                  <div className="mx-auto max-w-[1240px] pt-4 space-y-3">
                    <Placeholder label="A page with no navigation" />
                  </div>
                </div>
              </Frame>
            )}
          />
        </div>
      </StudentPreview>
    </WidePage>
  );
}
