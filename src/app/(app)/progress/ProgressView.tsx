import type { ReactNode } from 'react';
import Link from 'next/link';
import Sparky from '@/components/Sparky';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import ListRow from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import Icon, { type IconName, type IconTone } from '@/components/ui/Icon';
import Note from '@/components/ui/Note';
import Highlight from '@/components/ui/Highlight';
import MasteryDots from '@/components/ui/MasteryDots';
import TopicSticker from '@/components/ui/TopicSticker';
import { topicClasses } from '@/data/topicColors';
import { masteryBand } from '@/lib/masteryBand';
import type { DashboardData } from '@/types';
import type { HomeRecentActivity } from '@/lib/student/homeData';
import {
  countInBand,
  groupTopicsByBand,
  progressFacts,
  progressHero,
  readinessNote,
  readinessScore,
  showsReadiness,
} from '@/lib/student/progressView';
import type { BandedTopic, ProgressFact, ProgressTopic, TopicBandGroup } from '@/lib/student/progressView';
import { PageDoodle, ReadinessMeter, StatChip, WeekChart } from './progressParts';
import SendProgressButton from '@/components/progress/SendProgressButton';

// The Progress screen without its data loading (page.tsx does that), so the dev
// story page can show it with sample numbers. Both looks, three layouts:
//
//   Phone     one column: the switch to League, the headline numbers (ring and
//             chips), this week, the facts card (topics started, topics
//             Strong, the last test; the exam-readiness score instead only
//             when EXAM_READINESS=on), the topics by mastery band,
//             then Sparky's note on what to do next, "Lately" and two links.
//   Tablet    two panes: numbers, week, facts and the note on the left;
//             the topics on the right.
//   Laptop    three areas: numbers | topics | Sparky's note, Lately and links.
//             A pencil doodle in the corner (laptop only, Notebook only, decoration).
//
// The topics stay grouped by mastery band, best band first: the count on the
// hero ring is the count the child can see in the "Mastered" group. Each topic
// carries its family's sticker and pencil dots.

/**
 * One topic as GET /api/dashboard reports it for a keyed grade (Grade 5 and
 * the other grades whose topics share one database topic): a topic-tree node
 * with the Brain Engine's stored numbers.
 */
export interface NodeTopic {
  id: string;
  name: string;
  emoji: string;
  href: string;
  extra: boolean;
  attempted: number;
  correct: number;
  accuracy: number;
  mastery: number;
  status: string;
}

/** The dashboard response, with the per-topic rows keyed grades also get. */
export type ProgressData = DashboardData & {
  nodeTopics?: NodeTopic[] | null;
  nodeTopicsMastered?: number | null;
};

/**
 * The topics this page lists. A keyed grade (Grade 5 …) keeps all its questions
 * under ONE database topic, so `topics` is a single row for the whole grade; its
 * real topics come as `nodeTopics`, each with its own link.
 */
export function progressTopicRows(data: ProgressData): ProgressTopic[] {
  const nodeTopics = data.nodeTopics;
  if (Array.isArray(nodeTopics) && nodeTopics.length > 0) {
    return nodeTopics.map((t) => ({
      id: t.id,
      name: t.name,
      attempted: t.attempted,
      correct: t.correct,
      href: t.href,
    }));
  }
  return (data.topics ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    attempted: t.attempted,
    correct: t.correct,
    href: `/practice/${t.id}`,
  }));
}

/** What Sparky suggests next, from the bands already worked out (never a telling-off). */
export function nextStep(groups: TopicBandGroup[]): { kind: 'almost' | 'more' | 'new' | 'fresh' | 'start'; topic: BandedTopic | null } {
  const band = (id: string) => groups.find((g) => g.band.id === id);
  const started = groups.some((g) => g.band.id !== 'not_started');
  if (!started) return { kind: 'start', topic: null };
  const getting = band('getting_there');
  if (getting && getting.topics.length > 0) return { kind: 'almost', topic: getting.topics[0] };
  const keep = band('keep_practising');
  if (keep && keep.topics.length > 0) return { kind: 'more', topic: keep.topics[0] };
  const fresh = band('not_started');
  if (fresh && fresh.topics.length > 0) return { kind: 'new', topic: fresh.topics[0] };
  return { kind: 'fresh', topic: null };
}

// ── Layout ────────────────────────────────────────────────────────────────────

export interface ProgressGridProps {
  /** Across the top (the switch to League). */
  top: ReactNode;
  /** Headline numbers, this week, the facts (or readiness). */
  numbers: ReactNode;
  topics: ReactNode;
  /** Sparky's note, Lately, the two links. */
  aside: ReactNode;
}

/**
 * The three layouts, one set of markup (the page and its skeleton both use it).
 * On a phone the two column wrappers are `display: contents` and `order` puts
 * the slots in phone order; on a tablet the first wrapper is the left column;
 * on a laptop the wrappers are `contents` again and each slot takes a column.
 */
export function ProgressGrid({ top, numbers, topics, aside }: ProgressGridProps) {
  return (
    <div
      className={
        'flex flex-col gap-6 ' +
        'tab:grid tab:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] tab:items-start tab:gap-x-6 tab:gap-y-6 ' +
        'lap:grid-cols-[minmax(0,1fr)_minmax(340px,1.2fr)_300px] lap:gap-x-[30px]'
      }
    >
      <div className="min-w-0 tab:col-span-2 lap:col-span-3">{top}</div>
      <div className="contents tab:flex tab:flex-col tab:gap-6 tab:min-w-0 lap:contents">
        <div className="order-1 tab:order-none flex flex-col gap-6 min-w-0 lap:col-start-1 lap:row-start-2">{numbers}</div>
        <div className="order-3 tab:order-none flex flex-col gap-5 min-w-0 lap:col-start-3 lap:row-start-2">{aside}</div>
      </div>
      <div className="order-2 tab:order-none min-w-0 lap:col-start-2 lap:row-start-2">{topics}</div>
    </div>
  );
}

/** The page frame: wide page, header, the paper with room for the phone tabs. */
export function ProgressFrame({ subtitle, children }: { subtitle?: string; children: ReactNode }) {
  return (
    <WidePage className="relative max-w-[1240px] min-h-screen pb-24 tab:pb-12">
      <PageDoodle className="right-24 top-8" />
      <PageHeader title="My progress" subtitle={subtitle} avatar />
      <div className="px-4 pt-4 tab:pt-1">{children}</div>
    </WidePage>
  );
}

// ── Pieces ────────────────────────────────────────────────────────────────────

const LINK_CLASS =
  'flex-1 min-h-[48px] flex items-center justify-center gap-1.5 rounded-[var(--segment-item-shape)] border-2 text-label font-extrabold';

/** "My progress | League": the two pages that share the Progress tab. */
export function ProgressSwitch({ current }: { current: 'progress' | 'league' }) {
  const on = `${LINK_CLASS} bg-card border-[color:var(--color-sticker-edge)] text-ink shadow-hard-xs`;
  const off = `${LINK_CLASS} border-transparent text-ink-muted hover:text-ink transition-colors`;
  return (
    <nav
      aria-label="Progress sections"
      className="flex gap-1 bg-soft border-2 border-[color:var(--card-line)] rounded-[var(--segment-shape)] p-1 w-full max-w-[420px] [--icon-fill:transparent]"
    >
      {current === 'progress' ? (
        <span aria-current="page" className={on}>My progress</span>
      ) : (
        <Link href="/progress" className={off}>My progress</Link>
      )}
      {current === 'league' ? (
        <span aria-current="page" className={on}>
          <Icon name="trophy" size={22} tone="star" />League
        </span>
      ) : (
        <Link href="/leaderboard" className={off}>
          <Icon name="trophy" size={22} />League
        </Link>
      )}
    </nav>
  );
}

const RING_R = 42;
const RING_LENGTH = 2 * Math.PI * RING_R;

/** The ring in the hero: how much of the grade is mastered, with the count in the middle. */
function MasteredRing({ mastered, total, pct }: { mastered: number; total: number; pct: number }) {
  return (
    <div className="relative w-28 h-28 shrink-0" role="img" aria-label={`${mastered} of ${total} topics mastered`}>
      <svg width="112" height="112" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="48" strokeWidth="2" className="fill-card [stroke:var(--color-sticker-edge)]" />
        <circle cx="50" cy="50" r={RING_R} strokeWidth="9" className="fill-none stroke-soft" />
        {pct > 0 && (
          <circle
            cx="50"
            cy="50"
            r={RING_R}
            strokeWidth="9"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - pct / 100)}
            strokeLinecap="round"
            transform="rotate(-90 50 50)"
            className="fill-none [stroke:var(--color-ring-mastered)]"
          />
        )}
        <circle cx="50" cy="50" r="36" strokeWidth="2" className="fill-none [stroke:var(--color-sticker-edge)]" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
        <span className="font-display text-display text-ink leading-none">{mastered}</span>
        <span className="text-caption text-ink-muted">{`of ${total}`}</span>
      </div>
    </div>
  );
}

/** A topic in its band: the family sticker and dots, the name, how it is going. */
function TopicTile({ t }: { t: BandedTopic }) {
  return (
    <Link
      href={t.href}
      className={`h-full min-h-[64px] flex flex-col gap-2 bg-card rounded-card border-2 border-line px-3 pt-3 pb-2.5 hover:border-line-strong active:scale-[0.98] transition-[border-color,transform] duration-150 ${
        topicClasses(t.id).scope
      }`}
    >
      <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2.5">
        <TopicSticker topic={t.id} size="sm" className="ml-0.5" />
        <MasteryDots pct={t.pct} attempted={t.attempted} topic={t.id} label={false} />
      </span>
      <span className="text-label font-extrabold text-ink line-clamp-2 break-words">{t.name}</span>
      <span className="text-caption text-ink-muted">
        {t.attempted > 0 ? `${t.correct} of ${t.attempted} right` : 'Tap to start'}
      </span>
    </Link>
  );
}

/** One mastery band: its dots and word (the key to the tiles), the count, and its topics. */
function BandGroup({ group }: { group: TopicBandGroup }) {
  const { band, topics } = group;
  return (
    <div>
      <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1 min-h-[32px]">
        <MasteryDots band={band.id} />
        <span className="sr-only">: </span>
        <span className="inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-full border-2 border-[color:var(--card-line)] bg-card text-caption font-extrabold text-ink">
          {topics.length}
        </span>
      </h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,9.25rem),1fr))] gap-3 mt-3">
        {topics.map((t) => (
          <li key={t.id} className="min-w-0">
            <TopicTile t={t} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function NextNote({ groups }: { groups: TopicBandGroup[] }) {
  const step = nextStep(groups);
  let say: ReactNode;
  if (step.kind === 'almost' && step.topic) {
    say = <><Highlight wrap>{step.topic.name}</Highlight> is getting there. A few more questions could make it Strong!</>;
  } else if (step.kind === 'more' && step.topic) {
    say = <>Next, try a few more questions on <Highlight wrap>{step.topic.name}</Highlight>. Little and often wins.</>;
  } else if (step.kind === 'new' && step.topic) {
    say = <>Ready for something new? Try <Highlight wrap>{step.topic.name}</Highlight>.</>;
  } else if (step.kind === 'fresh') {
    say = <>Every topic you have tried is going well. Keep them fresh!</>;
  } else {
    say = <>Pick any topic and try a few questions. It will show up on this page.</>;
  }
  return (
    <Note title="Sparky says" sparky={step.kind === 'fresh' ? 'cheering' : 'hello'} sparkySize={56} as="aside" aria-label="What to do next">
      {say}
    </Note>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

const FACT_ICON: Record<ProgressFact['id'], IconName> = { started: 'book', strong: 'star', test: 'paper' };
const FACT_TONE: Record<ProgressFact['id'], IconTone> = { started: 'sparky', strong: 'star', test: 'action' };

export interface ProgressViewProps {
  data: ProgressData;
  /** "Lately", from the Home data (empty: the card stays away). */
  lately: HomeRecentActivity[];
}

export default function ProgressView({ data, lately }: ProgressViewProps) {
  const topicRows = progressTopicRows(data);
  // The bands are worked out once and used for the hero AND the list, so the
  // number at the top always matches what the child can count below.
  const groups = groupTopicsByBand(topicRows);

  const { student, stats } = data;
  const week = Array.isArray(data.weeklyData) ? data.weeklyData : [];

  const totalAttempted = data.topics.reduce((s, t) => s + t.attempted, 0);
  const totalCorrect = data.topics.reduce((s, t) => s + t.correct, 0);
  const overallRightPct = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;

  const totalTopics = topicRows.length;
  const startedCount = totalTopics - countInBand(groups, 'not_started');
  const masteredCount = countInBand(groups, 'mastered');
  const hero = progressHero(masteredCount, startedCount, totalTopics);
  const hasPractised = startedCount > 0;

  const readiness = readinessScore({
    rightPct: overallRightPct,
    streakDays: stats.streakDays,
    topicsStarted: startedCount,
    topicsTotal: totalTopics,
  });
  const readinessWords = readinessNote(readiness);
  // The readiness score is hidden until it is rebuilt (src/lib/examReadiness.ts):
  // plain facts stand in its place.
  const readinessShown = showsReadiness(data);
  const facts = progressFacts(groups, data.lastMockTest);
  const weekTotal = week.reduce((s, d) => s + d.count, 0);

  const numbers = (
    <>
      {/* ── Hero: how many topics are mastered ── */}
      <Card as="section" pop aria-label="Topics mastered">
        <div className="flex flex-wrap items-center gap-4">
          {hasPractised ? (
            <MasteredRing mastered={masteredCount} total={totalTopics} pct={hero.pct} />
          ) : (
            <div className="shrink-0">
              <Sparky mood="hello" size={88} />
            </div>
          )}
          <div className="flex-1 min-w-0 basis-[11rem]">
            <h2 className="font-display text-heading text-ink leading-tight">{hero.title}</h2>
            <p className="text-label text-ink-muted mt-1">{hero.line}</p>
          </div>
        </div>
        {hasPractised ? (
          <div className="flex items-center gap-2 flex-wrap mt-4">
            <StatChip icon="check" tone="success">{`${stats.totalSolved} solved`}</StatChip>
            <StatChip icon="streak" tone="sparky">
              {stats.streakDays > 0 ? `${stats.streakDays} day streak` : 'No streak yet'}
            </StatChip>
            <StatChip icon="target" tone="action">{`${overallRightPct}% right`}</StatChip>
          </div>
        ) : (
          <div className="mt-4">
            <Button href="/practice" full iconEnd="arrow-right">
              Start practising
            </Button>
          </div>
        )}
      </Card>

      {/* ── This week ── */}
      {week.length > 0 && (
        <Card as="section">
          <SectionTitle size="title" aside={weekTotal > 0 ? `${weekTotal} in all` : undefined}>
            This week
          </SectionTitle>
          <p className="text-label text-ink-muted">Questions you answered each day</p>
          <WeekChart week={week} label="Questions you answered each day" />
        </Card>
      )}

      {/* ── How ready am I for the exam? (only when EXAM_READINESS=on) ── */}
      {hasPractised && readinessShown && (
        <Card as="section">
          <SectionTitle size="title">How ready am I for the exam?</SectionTitle>
          <ReadinessMeter score={readiness} words={readinessWords.text} />
        </Card>
      )}

      {/* ── So far: plain facts while the readiness score is hidden ── */}
      {hasPractised && !readinessShown && (
        <Card as="section" aria-label="So far">
          <SectionTitle size="title">So far</SectionTitle>
          <ul className="flex items-center gap-2 flex-wrap mt-3" data-testid="progress-facts">
            {facts.map((f) => (
              <li key={f.id}>
                <StatChip icon={FACT_ICON[f.id]} tone={FACT_TONE[f.id]}>{f.text}</StatChip>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );

  const topics =
    groups.length > 0 ? (
      <section className="space-y-5" aria-labelledby="progress-my-topics">
        <div>
          <div id="progress-my-topics">
            <SectionTitle>My topics</SectionTitle>
          </div>
          <p className="text-label text-ink-muted">Tap a topic to practise it.</p>
        </div>
        {groups.map((group) => (
          <BandGroup key={group.band.id} group={group} />
        ))}
      </section>
    ) : (
      <EmptyState icon="book" title="No topics here yet" line="More are on the way!" />
    );

  const aside = (
    <>
      <NextNote groups={groups} />

      {/* ── Lately ── */}
      {lately.length > 0 && (
        <Card as="section">
          <SectionTitle size="title">Lately</SectionTitle>
          <ul className="space-y-3 mt-3">
            {lately.slice(0, 3).map((act, i) => {
              const band = masteryBand(act.pct, act.attempted);
              return (
                <li key={i} className="flex items-center gap-3">
                  <span
                    className="w-11 h-11 rounded-tile bg-soft border-2 border-[color:var(--card-line)] grid place-items-center text-ink shrink-0"
                    aria-hidden="true"
                  >
                    <Icon name="book" size={26} tone="sparky" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-label font-extrabold text-ink truncate">{act.topicName}</span>
                    <span className="block text-caption text-ink-muted">{`${act.correct} of ${act.attempted} right · ${act.timeAgo}`}</span>
                  </span>
                  <span className={`text-label font-extrabold ${band.text}`}>{`${act.pct}%`}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {/* ── More ── */}
      <div className="space-y-3">
        <ListRow href="/learn/mistakes" icon="search" title="Slips to watch for" sub="Common slips and how to dodge them" />
        <ListRow href="/progress/report" icon="share" title="Share with a parent" sub="Make a report a grown-up can read" />
        {/* One tap: the last 7 days go to the parent email on record (no address to type). */}
        <SendProgressButton full />
      </div>
    </>
  );

  return (
    <ProgressFrame subtitle={`${student.name} · Grade ${student.grade}`}>
      <div className="animate-fade-in">
        <ProgressGrid top={<ProgressSwitch current="progress" />} numbers={numbers} topics={topics} aside={aside} />
      </div>
    </ProgressFrame>
  );
}

/** Could not load: the same frame, with Sparky and a way to try again. */
export function ProgressMessage({ onRetry }: { onRetry: () => void }) {
  return (
    <ProgressFrame>
      <div className="max-w-[560px]">
        <EmptyState
          mood="thinking"
          title="Sparky could not find your progress"
          line="Check your connection and try again."
          action={{ label: 'Try again', onClick: onRetry }}
        />
      </div>
    </ProgressFrame>
  );
}
