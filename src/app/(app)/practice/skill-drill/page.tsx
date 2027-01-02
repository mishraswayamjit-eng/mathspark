'use client';

import { useEffect, useState } from 'react';
import { logError } from '@/lib/logger';
import {
  availableDrillLevels,
  highestOpenDrillLevel,
  isDrillLevelOpen,
  type DrillLevelProgress,
} from '@/lib/drillUnlock';
import SkillDrillTopicsSkeleton from './SkillDrillTopicsSkeleton';
import { useStudent } from '@/components/shell/StudentProvider';
import PageHeader from '@/components/ui/PageHeader';
import ListRow from '@/components/ui/ListRow';
import EmptyState from '@/components/ui/EmptyState';
import LoadFailed from '@/components/ui/LoadFailed';
import Note from '@/components/ui/Note';
import Icon from '@/components/ui/Icon';
import SectionTitle from '@/components/ui/SectionTitle';
import { WidePage } from '@/components/ui/PageColumn';
import { FAMILY_TITLE } from '@/data/topicColors';
import type { TopicFamily } from '@/data/topicColors';
import { drillTopicLook, LevelIcon } from './drillLook';

// ── Types ─────────────────────────────────────────────────────────────────────

interface LevelInfo {
  levelId: string;
  name: string;
  label: string;
  color: string;
  gradeRange: number[];
  sessionsAvailable: number;
}

interface TopicInfo {
  topicId: string;
  displayName: string;
  icon: string;
  description: string;
  levels: Record<string, LevelInfo>;
}

interface LevelMeta {
  label: string;
  emoji: string;
  description: string;
}

interface Meta {
  levelLabels: Record<string, LevelMeta>;
}

// ── Progress helpers ──────────────────────────────────────────────────────────

type LevelProgress = DrillLevelProgress;

type DrillProgress = Record<string, Record<string, LevelProgress>>;

const STORAGE_KEY = 'mathspark_drill_progress';

function loadProgress(): DrillProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DrillProgress;
  } catch { /* ignore */ }
  return {};
}

function getTopicProgress(progress: DrillProgress, topicId: string): Record<string, LevelProgress> {
  return progress[topicId] ?? {};
}

/**
 * `available` is the list of levels this child is shown for the topic. Whether a
 * level is open is decided in src/lib/drillUnlock.ts, the same rule the level
 * page uses.
 */
function getLevelStatus(
  topicLevels: Record<string, LevelProgress>,
  levelId: string,
  available: string[],
): 'locked' | 'available' | 'started' | 'passed' | 'mastered' {
  if (!isDrillLevelOpen(levelId, available, topicLevels)) return 'locked';
  const lp = topicLevels[levelId];
  if (!lp) return 'available';
  if (lp.bestScore >= 9) return 'mastered';
  if (lp.bestScore >= 7) return 'passed';
  if (Object.keys(lp.sessions).length > 0) return 'started';
  return 'available';
}

// ── How a level looks in a topic row ──────────────────────────────────────────

const LEVELS = ['L1', 'L2', 'L3', 'L4', 'L5'];

type LevelStatus = ReturnType<typeof getLevelStatus>;

const DOT = 'w-7 h-7 rounded-[8px] flex items-center justify-center text-caption font-extrabold border-2 shrink-0 tabular-nums [--icon-fill:transparent]';

const DOT_TONE: Record<LevelStatus, string> = {
  mastered: 'bg-star border-[color:var(--fill-outline)] text-ink',
  passed: 'bg-success-soft border-success text-success',
  started: 'bg-hint border-hint-ink text-hint-ink',
  available: 'bg-card border-line text-ink',
  locked: 'bg-soft border-line border-dashed text-ink-muted',
};

const STATUS_WORD: Record<LevelStatus, string> = {
  mastered: 'mastered',
  passed: 'passed',
  started: 'started',
  available: 'ready to start',
  locked: 'locked',
};

/** What sits inside a level's square: a star, a tick, a lock, or the level's number. */
function DotMark({ status, levelId }: { status: LevelStatus; levelId: string }) {
  if (status === 'mastered') return <Icon name="star" size={16} />;
  if (status === 'passed') return <Icon name="check" size={16} />;
  if (status === 'locked') return <Icon name="lock" size={14} />;
  return <>{levelId.slice(1)}</>;
}

/** Topics grouped by family, families in the order their first topic appears. */
function groupByFamily(list: TopicInfo[]): { family: TopicFamily; topics: TopicInfo[] }[] {
  const groups: { family: TopicFamily; topics: TopicInfo[] }[] = [];
  for (let i = 0; i < list.length; i++) {
    const family = drillTopicLook(list[i].topicId).family;
    let group = groups.find((g) => g.family === family);
    if (!group) {
      group = { family, topics: [] };
      groups.push(group);
    }
    group.topics.push(list[i]);
  }
  return groups;
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function SkillDrillTopicsPage() {
  const [topics, setTopics] = useState<Record<string, TopicInfo> | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<DrillProgress>({});
  // A request that did not come back: a kind "try again", never "not ready yet".
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The child's grade: from the app shell (the server's word) when it is known,
  // otherwise from the copy this device keeps, otherwise Grade 4.
  const { student: shellStudent } = useStudent();
  const shellGrade = shellStudent && shellStudent.grade >= 2 && shellStudent.grade <= 9 ? shellStudent.grade : null;

  useEffect(() => {
    setProgress(loadProgress());

    let live = true;
    setLoading(true);
    setFailed(false);
    const grade = shellGrade !== null ? String(shellGrade) : (localStorage.getItem('mathspark_student_grade') || '4');
    fetch(`/api/skill-drills?grade=${grade}`)
      .then((r) => { if (!r.ok) throw new Error(`skill-drills ${r.status}`); return r.json(); })
      .then((d: { meta: Meta; topics: Record<string, TopicInfo> }) => {
        if (!live) return;
        setMeta(d.meta);
        setTopics(d.topics);
      })
      .catch((err) => {
        logError('[skill-drill] fetch', err);
        if (live) setFailed(true);
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [shellGrade, attempt]);

  if (loading) {
    return <SkillDrillTopicsSkeleton />;
  }

  if (failed) {
    return (
      <LoadFailed
        layout="shell"
        header={<PageHeader title="Skill drills" backHref="/practice" backLabel="Back to Practise" />}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  }

  if (!topics || !meta) {
    return (
      <WidePage className="min-h-screen pb-24 tab:pb-12">
        <PageHeader title="Skill drills" backHref="/practice" backLabel="Back to Practise" />
        <div className="px-4 pt-5 tab:px-0 tab:pt-2 max-w-[560px]">
          <EmptyState
            mood="thinking"
            title="Skill drills aren't ready yet"
            line="Sparky is still setting them up. Let's do something else for now!"
            action={{ label: 'Go home', href: '/home' }}
          />
        </div>
      </WidePage>
    );
  }

  const topicList = Object.values(topics);
  const levelLabels = meta.levelLabels;
  const groups = groupByFamily(topicList);

  function topicRow(topic: TopicInfo) {
    const tp = getTopicProgress(progress, topic.topicId);
    // The levels this child is shown. The lowest of them is always open.
    const available = availableDrillLevels(topic.levels);
    const highestLevel = highestOpenDrillLevel(available, tp);
    const look = drillTopicLook(topic.topicId);

    // Count mastered and started levels
    const masteredCount = LEVELS.filter((l) => getLevelStatus(tp, l, available) === 'mastered').length;
    const passedCount = LEVELS.filter((l) => {
      const st = getLevelStatus(tp, l, available);
      return st === 'passed' || st === 'mastered';
    }).length;

    return (
      <ListRow
        href={`/practice/skill-drill/${topic.topicId}/${highestLevel}`}
        family={look.family}
        icon={look.icon}
        title={topic.displayName}
        sub={
          <>
            <span className="block truncate">{topic.description}</span>
            {/* One square per level */}
            <span className="flex items-center gap-1.5 mt-2">
              {LEVELS.map((lvl) => {
                const levelInfo = topic.levels[lvl];
                const ll = levelLabels[lvl];
                if (!levelInfo || levelInfo.sessionsAvailable === 0) {
                  return (
                    <span key={lvl} className={`${DOT} bg-soft border-line text-ink-muted`}>
                      <span aria-hidden="true">-</span>
                      <span className="sr-only">{`${ll?.label ?? lvl}: not for your grade`}</span>
                    </span>
                  );
                }

                const status = getLevelStatus(tp, lvl, available);
                return (
                  <span key={lvl} className={`${DOT} ${DOT_TONE[status]}`}>
                    <span aria-hidden="true" className="grid place-items-center"><DotMark status={status} levelId={lvl} /></span>
                    <span className="sr-only">{`${ll?.label ?? lvl}: ${STATUS_WORD[status]}`}</span>
                  </span>
                );
              })}

              {/* Progress summary */}
              <span className="ml-auto inline-flex items-center gap-2 text-caption font-extrabold text-ink-muted shrink-0 [--icon-fill:transparent]">
                {masteredCount > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-hint-ink">
                    {masteredCount}<Icon name="star" size={14} /><span className="sr-only"> mastered</span>
                  </span>
                )}
                {passedCount > masteredCount && (
                  <span className="inline-flex items-center gap-0.5 text-success">
                    {passedCount - masteredCount}<Icon name="check" size={14} /><span className="sr-only"> passed</span>
                  </span>
                )}
                {passedCount === 0 && masteredCount === 0 && 'Start'}
              </span>
            </span>
          </>
        }
      />
    );
  }

  return (
    <WidePage className="min-h-screen pb-24 tab:pb-12">
      <PageHeader
        title="Skill drills"
        subtitle={`${topicList.length} topics · master step by step`}
        backHref="/practice"
        backLabel="Back to Practise"
      />

      <div className="px-4 pt-5 tab:px-0 tab:pt-2">
        <div className="max-w-[1240px] grid gap-7 lap:grid-cols-[minmax(0,1fr)_340px] lap:items-start lap:gap-8">
          {/* How the drills work, and the five levels (beside the topics on a laptop) */}
          <aside className="grid gap-4 content-start tab:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] tab:items-start lap:grid-cols-1 lap:col-start-2 lap:row-start-1">
            <Note sparky="hello" sparkySize={56} title="Master any topic, step by step!">
              Each topic has 5 levels. Score 8/10 to unlock the next level. Score 9/10 for mastery!
            </Note>
            <section aria-labelledby="drill-levels-title" className="bg-card border-2 border-line rounded-card p-4 grid gap-3">
              <h2 id="drill-levels-title" className="font-display text-title text-ink">The five levels</h2>
              <ul className="grid gap-2" aria-label="The five levels">
                {LEVELS.map((lvl, i) => {
                  const ll = levelLabels[lvl];
                  return (
                    <li key={lvl} className="flex items-center gap-2.5 text-label font-bold text-ink">
                      <span className="w-8 h-8 rounded-note border-outline border-line bg-soft grid place-items-center shrink-0 text-ink">
                        <LevelIcon levelId={lvl} />
                      </span>
                      <span className="font-extrabold">{ll?.label ?? lvl}</span>
                      <span className="text-ink-muted">Level {i + 1}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          </aside>

          {/* Topic rows, by family */}
          <div className="grid gap-7 lap:col-start-1 lap:row-start-1">
            {groups.map((g) => (
              <section key={g.family} aria-labelledby={`drill-family-${g.family}`} className="min-w-0">
                <SectionTitle>
                  <span id={`drill-family-${g.family}`}>{FAMILY_TITLE[g.family]}</span>
                </SectionTitle>
                <ul className="grid grid-cols-1 gap-3 mt-3 tab:grid-cols-2 tab:gap-4">
                  {g.topics.map((topic) => (
                    <li key={topic.topicId} className="min-w-0 flex [&>*]:flex-1">
                      {topicRow(topic)}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </div>
    </WidePage>
  );
}
