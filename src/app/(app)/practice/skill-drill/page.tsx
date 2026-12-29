'use client';

import { useEffect, useState } from 'react';
import Sparky from '@/components/Sparky';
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
import Card from '@/components/ui/Card';
import ListRow from '@/components/ui/ListRow';
import EmptyState from '@/components/ui/EmptyState';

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

const DOT = 'w-6 h-6 rounded-full flex items-center justify-center text-caption border-2 shrink-0';

const DOT_TONE: Record<LevelStatus, string> = {
  mastered: 'bg-star border-ink text-ink',
  passed: 'bg-success-soft border-success text-success',
  started: 'bg-hint border-hint-ink text-hint-ink',
  available: 'bg-card border-line text-ink-muted',
  locked: 'bg-soft border-line text-ink-muted',
};

const STATUS_WORD: Record<LevelStatus, string> = {
  mastered: 'mastered',
  passed: 'passed',
  started: 'started',
  available: 'ready to start',
  locked: 'locked',
};

// ── Page ──────────────────────────────────────────────────────────────────────

export default function SkillDrillTopicsPage() {
  const [topics, setTopics] = useState<Record<string, TopicInfo> | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<DrillProgress>({});
  // The child's grade: from the app shell (the server's word) when it is known,
  // otherwise from the copy this device keeps, otherwise Grade 4.
  const { student: shellStudent } = useStudent();
  const shellGrade = shellStudent && shellStudent.grade >= 2 && shellStudent.grade <= 9 ? shellStudent.grade : null;

  useEffect(() => {
    setProgress(loadProgress());

    const grade = shellGrade !== null ? String(shellGrade) : (localStorage.getItem('mathspark_student_grade') || '4');
    fetch(`/api/skill-drills?grade=${grade}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((d: { meta: Meta; topics: Record<string, TopicInfo> }) => {
        setMeta(d.meta);
        setTopics(d.topics);
      })
      .catch((err) => logError('[fetch]', err))
      .finally(() => setLoading(false));
  }, [shellGrade]);

  if (loading) {
    return <SkillDrillTopicsSkeleton />;
  }

  if (!topics || !meta) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="Skill drills" backHref="/practice" backLabel="Back to Practise" />
        <div className="max-w-lg mx-auto px-4 pt-5">
          <EmptyState
            mood="thinking"
            title="Skill drills aren't ready yet"
            line="Sparky is still setting them up. Let's do something else for now!"
            action={{ label: 'Go home', href: '/home' }}
          />
        </div>
      </div>
    );
  }

  const topicList = Object.values(topics);
  const levelLabels = meta.levelLabels;

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title="Skill drills"
        subtitle={`${topicList.length} topics · master step by step`}
        backHref="/practice"
        backLabel="Back to Practise"
      />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        {/* Intro */}
        <Card className="flex items-start gap-3">
          <Sparky mood="happy" size={40} />
          <div>
            <p className="text-label font-extrabold text-ink">Master any topic, step by step!</p>
            <p className="text-caption text-ink-muted mt-0.5">
              Each topic has 5 levels. Score 8/10 to unlock the next level. Score 9/10 for mastery!
            </p>
          </div>
        </Card>

        {/* Level legend */}
        <ul className="flex flex-wrap gap-1.5" aria-label="The five levels">
          {LEVELS.map((lvl) => {
            const ll = levelLabels[lvl];
            return (
              <li key={lvl} className="ui-chip">
                <span aria-hidden="true">{ll?.emoji}</span>
                {ll?.label}
              </li>
            );
          })}
        </ul>

        {/* Topic rows */}
        <ul className="space-y-3">
          {topicList.map((topic) => {
            const tp = getTopicProgress(progress, topic.topicId);
            // The levels this child is shown. The lowest of them is always open.
            const available = availableDrillLevels(topic.levels);
            const highestLevel = highestOpenDrillLevel(available, tp);

            // Count mastered and started levels
            const masteredCount = LEVELS.filter((l) => getLevelStatus(tp, l, available) === 'mastered').length;
            const passedCount = LEVELS.filter((l) => {
              const st = getLevelStatus(tp, l, available);
              return st === 'passed' || st === 'mastered';
            }).length;

            return (
              <li key={topic.topicId}>
                <ListRow
                  href={`/practice/skill-drill/${topic.topicId}/${highestLevel}`}
                  emoji={topic.icon}
                  title={topic.displayName}
                  sub={
                    <>
                      <span className="block truncate">{topic.description}</span>
                      {/* Level dots */}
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
                              <span aria-hidden="true">
                                {status === 'mastered' ? '★' : status === 'passed' ? '✓' : ll?.emoji?.slice(0, 2) ?? lvl.slice(1)}
                              </span>
                              <span className="sr-only">{`${ll?.label ?? lvl}: ${STATUS_WORD[status]}`}</span>
                            </span>
                          );
                        })}

                        {/* Progress summary */}
                        <span className="ml-auto text-caption text-ink-muted shrink-0">
                          {masteredCount > 0 && <span className="text-hint-ink">{masteredCount}★</span>}
                          {passedCount > masteredCount && <span className="text-success ml-1">{passedCount - masteredCount}✓</span>}
                          {passedCount === 0 && masteredCount === 0 && 'Start'}
                        </span>
                      </span>
                    </>
                  }
                />
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
