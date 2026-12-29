import type { ReactNode } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import PageColumn, { WidePage } from '@/components/ui/PageColumn';
import Panes from '@/components/ui/Panes';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import Button from '@/components/ui/Button';

/**
 * Developer check page for the responsive shell and the layout parts
 * (src/components/shell/AppShell.tsx, src/components/ui/{PageColumn,Panes,Stage,ActionBar,PageHeader}).
 * Needs no database and no sign-in. Look at it at 390, 820, 1180 and 1440 wide.
 * Closed in production unless unlocked (the /dev layout).
 *
 * Signed out, the rail shows only the logo and the four destinations (no "Ask
 * Sparky", no avatar). Focus mode depends on the route, so it cannot be shown
 * here: open a practice session or a Living Maths lesson for that.
 */

function Placeholder({ label, note, tall = false }: { label: string; note?: string; tall?: boolean }) {
  return (
    <div
      className={`rounded-card border-2 border-dashed border-ink-muted bg-card p-4 ${tall ? 'min-h-[260px]' : 'min-h-[120px]'}`}
    >
      <p className="font-display text-title text-ink">{label}</p>
      {note ? <p className="text-label text-ink-muted mt-1">{note}</p> : null}
    </div>
  );
}

function Section({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-display text-heading text-ink">{title}</h2>
        <p className="text-label text-ink-muted">{note}</p>
      </div>
      {children}
    </section>
  );
}

export default function ShellCheckPage() {
  return (
    <WidePage className="min-h-screen bg-paper">
      <PageHeader
        title="Shell and layout parts"
        subtitle="Tabs under 700, rail from 700, sidebar from 1360"
        backHref="/dev"
        avatar
      />

      <div className="px-4 tab:px-0 pt-5 pb-8 space-y-10">
        <Section
          title="Header with a right slot"
          note="Phone: the ink bar. From 700: a title block on the paper; with a right slot it stays pinned and the slot sits in an ink chip."
        >
          {/* A short box so the pinned header can be seen sticking inside it. */}
          <div className="h-[220px] overflow-y-auto rounded-card border-2 border-line bg-paper">
            <PageHeader
              title="Quick test"
              backHref="/dev/shell"
              backLabel="Exit test"
              right={
                <span className="flex items-center gap-3">
                  <span className="text-caption text-white/70">3/10</span>
                  <span role="timer" className="text-label font-extrabold tabular-nums text-white">
                    12:30
                  </span>
                </span>
              }
            />
            <div className="p-4 space-y-3">
              <Placeholder label="Question" note="Scroll this box: the header stays at the top." />
              <Placeholder label="More of the page" />
            </div>
          </div>
        </Section>

        <Section
          title="PageColumn (the legacy column)"
          note="Every page sits in this 560px column until it renders <WidePage>. This page is a WidePage; the box below is a PageColumn."
        >
          <div className="rounded-card border-2 border-line p-2">
            <PageColumn>
              <Placeholder label="A legacy page" note="Centred, at most 560px wide, on the paper beside the rail." />
            </PageColumn>
          </div>
        </Section>

        <Section
          title="Panes: two"
          note="Phone: stacked. From 700: two columns."
        >
          <Panes
            main={<Placeholder label="main" note="Today's plan" tall />}
            side={<Placeholder label="side" note="Your topics" tall />}
          />
        </Section>

        <Section
          title="Panes: three"
          note="Phone: stacked. From 700: two columns with the aside on its own row below. From 1360: three columns, the aside 340px."
        >
          <Panes
            main={<Placeholder label="main" note="Next step and plan" tall />}
            side={<Placeholder label="side" note="Topics" tall />}
            aside={<Placeholder label="aside" note="Sparky, IPM countdown, daily puzzle" tall />}
          />
        </Section>

        <Section
          title="Stage"
          note="Phone and tablet upright: stage, actions, then help below. From 1180: help beside (360px; 420px from 1360). The actions are an ActionBar: fixed to the bottom on a phone, inline from 700."
        >
          <Stage
            stage={<Placeholder label="stage" note="The question or the board: the big maths area." tall />}
            side={
              <div className="space-y-4">
                <Placeholder label="side: working pad" tall />
                <Placeholder label="side: Sparky says" />
              </div>
            }
            footer={
              <ActionBar aria-label="Question actions">
                <Button variant="secondary">Hint</Button>
                <Button className="flex-1 tab:flex-none">Check</Button>
              </ActionBar>
            }
          />
        </Section>
      </div>
    </WidePage>
  );
}
