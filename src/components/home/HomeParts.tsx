import Link from 'next/link';
import Sparky from '@/components/Sparky';
import AvatarLink from '@/components/shell/AvatarLink';
import NextUpCard from '@/components/home/NextUpCard';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import Note from '@/components/ui/Note';
import Highlight from '@/components/ui/Highlight';
import type { ContinueTopic } from '@/lib/student/homeView';
import { displayName } from '@/lib/displayName';

// The pieces of the Home screen that the server page renders (Notebook look,
// design/looks/notebook/home.html). No hooks; AvatarLink is a client part.

/** "Tuesday 29 December", by India time (the same clock as the greeting). */
export function dateForIndia(now: Date): string {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

// Greeting (home.html `.greet`): the grade and date, then the big hello with
// the name under the highlighter. On a phone the avatar (the way to Profile)
// sits at the end; from `tab` the rail carries it.
export function Greeting({ greeting, name, grade, date }: { greeting: string; name: string; grade: number; date: string }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="text-label font-bold text-ink-muted">{`Grade ${grade} · ${date}`}</p>
        <h1 className="mt-1 font-display text-display text-ink leading-tight [overflow-wrap:anywhere]">
          {greeting}, <Highlight>{displayName(name)}</Highlight>!
        </h1>
      </div>
      <div className="tab:hidden shrink-0">
        <AvatarLink />
      </div>
    </div>
  );
}

// The surface outline (2px in Notebook, none in Adventure) and the card shadow (none in Notebook).
const CHIP = 'inline-flex items-center gap-2 min-h-[48px] pl-2.5 pr-3.5 py-1.5 bg-card border-outline border-line shadow-card rounded-control text-label font-extrabold text-ink whitespace-nowrap';

// Streak, today's XP and the league (home.html `.stats`).
export function StatsChips({
  streak,
  todayXP,
  leagueName,
  leagueRank,
}: {
  streak: number;
  todayXP: number;
  leagueName: string;
  leagueRank: number | null;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <div className={CHIP}>
        <Icon name="streak" size={26} tone="sparky" />
        {streak > 0 ? (
          <span>{`${streak}-day streak`}</span>
        ) : (
          <span>No streak yet</span>
        )}
      </div>
      <div className={CHIP}>
        <Icon name="star" size={26} tone="star" />
        <span>
          <span>{`${todayXP} XP`}</span>
          <span className="font-bold text-ink-muted"> today</span>
        </span>
      </div>
      <Link href="/leaderboard" className={`${CHIP} hover:border-line-strong transition-colors`}>
        <Icon name="trophy" size={26} tone="star" />
        <span>{`${leagueName}${leagueRank ? ` #${leagueRank}` : ''}`}</span>
      </Link>
    </div>
  );
}

// "Next up" when the rules have no suggestion: the topic to carry on with, or a
// welcome for a child who has not practised yet. Same card as NextActionCard.
export function HeroCard({ continueTopic }: { continueTopic: ContinueTopic | null }) {
  return (
    <section aria-label="What to do next">
      {continueTopic ? (
        <NextUpCard
          title={`Carry on with ${continueTopic.topicName}`}
          reason={continueTopic.reason || 'Pick up where you left off.'}
          href={continueTopic.url}
          buttonLabel="Let's go"
          topicId={continueTopic.topicId}
          tape
          wide
        />
      ) : (
        <NextUpCard
          title="Welcome to MathSpark!"
          reason="Pick a topic and try your first few questions."
          href="/chapters"
          buttonLabel="Start"
          sparky
          tape
          wide
        />
      )}
    </section>
  );
}

// What Sparky says today (home.html "Sparky says"): the narration line as a
// sticky note. Sparky stands beside it on a phone and on top of it from `tab`.
export function SparkyNote({ text }: { text: string }) {
  return (
    <div className="flex items-end gap-3 tab:flex-col tab:items-stretch tab:gap-0">
      <span aria-hidden="true" className="shrink-0 tab:self-end tab:mr-4 tab:-mb-3 relative z-10">
        <Sparky mood="happy" size={52} className="tab:hidden" />
        <Sparky mood="happy" size={72} className="hidden tab:block lap:hidden" />
        <Sparky mood="happy" size={104} idle className="hidden lap:block" />
      </span>
      <Note title="Sparky says" className="flex-1 min-w-0">
        {text}
      </Note>
    </div>
  );
}

// A recent win (85% or more within the last 12 hours): one cheer at a time.
export function RecentWinCard({
  topicName,
  correct,
  attempted,
  pct,
}: {
  topicName: string;
  correct: number;
  attempted: number;
  pct: number;
}) {
  return (
    <Card accent="success">
      <div className="flex items-center gap-3">
        <div className="shrink-0">
          <Sparky mood="happy" size={44} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-display text-title text-ink">
            You aced {topicName}! <span aria-hidden="true">🎉</span>
          </p>
          <p className="text-label text-ink-muted">{`${correct}/${attempted} correct · ${pct}%`}</p>
        </div>
      </div>
    </Card>
  );
}

// Only while a Pro trial is running: small, and last.
export function TrialNote({ daysLeft }: { daysLeft: number }) {
  return (
    <div className="bg-hint border-outline border-hint-ink shadow-card rounded-card px-4 py-2 flex items-center justify-between gap-3">
      <p className="text-hint-ink text-label">
        <span className="font-extrabold">Pro trial:</span> {`${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}
      </p>
      <Link
        href="/pricing"
        className="text-caption font-extrabold text-ink bg-card border-2 border-line-strong rounded-full px-3 min-h-[48px] flex items-center gap-1 shrink-0 ui-edge-soft [--icon-fill:transparent]"
      >
        Upgrade
        <Icon name="arrow-right" size={18} />
      </Link>
    </div>
  );
}
