'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import QuestionCard from '@/components/QuestionCard';
import HintSystem from '@/components/HintSystem';
import StepByStep from '@/components/StepByStep';
import MisconceptionPopup from '@/components/MisconceptionPopup';
import Sparky from '@/components/Sparky';
import Confetti from '@/components/Confetti';
import { useSounds } from '@/hooks/useSounds';
import type { Question, AnswerKey, StepItem } from '@/types';
import { logError } from '@/lib/logger';
import { publishScreenContext, clearScreenContext } from '@/lib/sparkyContext';
import { logContentView } from '@/lib/contentView';
import { availableDrillLevels, isDrillLevelOpen, type DrillLevelProgress } from '@/lib/drillUnlock';
import SkillDrillLevelSkeleton from '../SkillDrillLevelSkeleton';
import { useStudent } from '@/components/shell/StudentProvider';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import ListRow from '@/components/ui/ListRow';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';

// ── Types ─────────────────────────────────────────────────────────────────────

interface DrillQuestion {
  questionNumber: number;
  difficulty: string;
  sourceId: string;
  questionText: string;
  questionLatex: string;
  options: { id: string; text: string }[];
  correctAnswer: string;
  hints: string[];
  stepByStep: { step: number; text: string; latex: string }[];
  misconceptions: Record<string, string>;
  progressPosition: number;
}

interface DrillSession {
  sessionId: string;
  topicId: string;
  levelId: string;
  sessionNumber: number;
  totalQuestions: number;
  passingScore: number;
  masteryScore: number;
  unlockNextLevel: number;
  questions: DrillQuestion[];
  answerKey: Record<string, string>;
}

interface SessionListItem {
  sessionId: string;
  topicId: string;
  levelId: string;
  sessionNumber: number;
  totalQuestions: number;
  passingScore: number;
  masteryScore: number;
  unlockNextLevel: number;
}

interface TopicInfo {
  topicId: string;
  displayName: string;
  icon: string;
  description: string;
  levels: Record<string, {
    levelId: string;
    name: string;
    label: string;
    color: string;
    sessionsAvailable: number;
  }>;
}

interface LevelMeta {
  label: string;
  emoji: string;
  description: string;
}

// ── Progress helpers ──────────────────────────────────────────────────────────

type LevelProgress = DrillLevelProgress;

type DrillProgressMap = Record<string, Record<string, LevelProgress>>;

const STORAGE_KEY = 'mathspark_drill_progress';

function loadProgress(): DrillProgressMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DrillProgressMap;
  } catch { /* ignore */ }
  return {};
}

function saveSessionScore(topicId: string, levelId: string, sessionNum: number, score: number): DrillProgressMap {
  const progress = loadProgress();
  if (!progress[topicId]) progress[topicId] = {};
  if (!progress[topicId][levelId]) progress[topicId][levelId] = { bestScore: 0, sessions: {}, unlocked: true };

  const lp = progress[topicId][levelId];
  const prevBest = lp.sessions[String(sessionNum)] ?? 0;
  if (score > prevBest) lp.sessions[String(sessionNum)] = score;
  lp.bestScore = Math.max(lp.bestScore, score);

  // Unlock next level if score >= unlockNextLevel (8)
  if (score >= 8) {
    const levels = ['L1', 'L2', 'L3', 'L4', 'L5'];
    const idx = levels.indexOf(levelId);
    if (idx >= 0 && idx < levels.length - 1) {
      const nextLevel = levels[idx + 1];
      if (!progress[topicId][nextLevel]) {
        progress[topicId][nextLevel] = { bestScore: 0, sessions: {}, unlocked: true };
      } else {
        progress[topicId][nextLevel].unlocked = true;
      }
    }
  }

  // Ensure L1 is always unlocked
  if (!progress[topicId]['L1']) {
    progress[topicId]['L1'] = { bestScore: 0, sessions: {}, unlocked: true };
  } else {
    progress[topicId]['L1'].unlocked = true;
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  return progress;
}

// ── Adapt question for QuestionCard ───────────────────────────────────────────

function adaptQuestion(q: DrillQuestion, sessionId: string): Question {
  const opts = q.options ?? [];
  return {
    id: q.sourceId || `${sessionId}_Q${q.questionNumber}`,
    topicId: '',
    subTopic: q.difficulty,
    difficulty: (q.difficulty === 'Easy' ? 'Easy' : q.difficulty === 'Hard' ? 'Hard' : 'Medium') as Question['difficulty'],
    questionText: q.questionText,
    questionLatex: q.questionLatex ?? '',
    option1: opts[0]?.text ?? '',
    option2: opts[1]?.text ?? '',
    option3: opts[2]?.text ?? '',
    option4: opts[3]?.text ?? '',
    correctAnswer: (q.correctAnswer ?? 'A') as AnswerKey,
    hint1: q.hints?.[0] ?? '',
    hint2: q.hints?.[1] ?? '',
    hint3: q.hints?.[2] ?? '',
    stepByStep: (q.stepByStep ?? []).map((s) => ({
      step: s.step,
      text: s.text,
      latex: s.latex,
    })) as StepItem[],
    misconceptionA: q.misconceptions?.A ?? '',
    misconceptionB: q.misconceptions?.B ?? '',
    misconceptionC: q.misconceptions?.C ?? '',
    misconceptionD: q.misconceptions?.D ?? '',
    source: 'skill_drill',
  };
}

// ── Score verdict ─────────────────────────────────────────────────────────────

/** The headline for a finished session. `tone` is a text colour from the role tokens. */
function getVerdict(score: number, total: number, passing: number, mastery: number, unlock: number) {
  if (score >= mastery) return { label: 'Mastered!', tone: 'text-success', emoji: '🏆', mood: 'celebrating' as const };
  if (score >= unlock) return { label: 'Level unlocked!', tone: 'text-success', emoji: '🔓', mood: 'celebrating' as const };
  if (score >= passing) return { label: 'Passed!', tone: 'text-success', emoji: '✅', mood: 'happy' as const };
  if (score >= total / 2) return { label: 'Almost there!', tone: 'text-hint-ink', emoji: '💪', mood: 'encouraging' as const };
  return { label: 'Keep practising!', tone: 'text-ink', emoji: '🌱', mood: 'encouraging' as const };
}

/** One line of the "what this score reached" card. */
function GoalRow({ goal, reached, done, need }: { goal: string; reached: boolean; done: string; need: number }) {
  return (
    <div className="flex items-center justify-between gap-3 text-label">
      <span className="text-ink-muted">{goal}</span>
      <span className={`font-extrabold ${reached ? 'text-success' : 'text-ink-muted'}`}>
        {reached ? done : `Need ${need} more`}
      </span>
    </div>
  );
}

// ── Phase types ───────────────────────────────────────────────────────────────

type Phase = 'sessions' | 'drill' | 'results';

// ── Page Component ────────────────────────────────────────────────────────────

export default function SkillDrillSessionPage() {
  const params = useParams<{ topicId: string; levelId: string }>();
  const topicId = params.topicId;
  const levelId = params.levelId;

  const { playCorrect, playWrong, playLevelUp, playStreak } = useSounds();

  // ── State ────────────────────────────────────────────────────────────────────
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [topicInfo, setTopicInfo] = useState<TopicInfo | null>(null);
  const [levelMeta, setLevelMeta] = useState<Record<string, LevelMeta>>({});
  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [progress, setProgress] = useState<DrillProgressMap>({});

  // Drill state
  const [phase, setPhase] = useState<Phase>('sessions');
  const [activeSession, setActiveSession] = useState<DrillSession | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [selected, setSelected] = useState<AnswerKey | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [hintLevel, setHintLevel] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);

  // ── Load sessions list ───────────────────────────────────────────────────────
  // The child's grade: from the app shell (the server's word) when it is known,
  // otherwise from the copy this device keeps, otherwise Grade 4.
  const { student: shellStudent } = useStudent();
  const shellGrade = shellStudent && shellStudent.grade >= 2 && shellStudent.grade <= 9 ? shellStudent.grade : null;

  useEffect(() => {
    setProgress(loadProgress());

    const grade = shellGrade !== null ? String(shellGrade) : (localStorage.getItem('mathspark_student_grade') || '4');
    Promise.all([
      fetch(`/api/skill-drills?grade=${grade}`).then((r) => { if (!r.ok) throw new Error('Skill drills fetch failed'); return r.json(); }),
      fetch(`/api/skill-drills?topic=${topicId}&level=${levelId}&grade=${grade}`).then((r) => { if (!r.ok) throw new Error('Session fetch failed'); return r.json(); }),
    ])
      .then(([topicsData, sessionsData]) => {
        const t = topicsData.topics?.[topicId] as TopicInfo | undefined;
        setTopicInfo(t ?? null);
        setLevelMeta(topicsData.meta?.levelLabels ?? {});
        setSessions(sessionsData.sessions ?? []);
      })
      .catch((err) => { logError('[skill-drill] fetch drill data', err); setError('This drill didn\'t load. Check your internet and try again.'); })
      .finally(() => setLoading(false));
  }, [topicId, levelId, shellGrade]);

  // ── Start a session ──────────────────────────────────────────────────────────
  const startSession = useCallback((sessionNum: number) => {
    setLoading(true);
    fetch(`/api/skill-drills?topic=${topicId}&level=${levelId}&session=${sessionNum}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((d: { session: DrillSession }) => {
        if (d.session) {
          setActiveSession(d.session);
          setPhase('drill');
          setCurrentIdx(0);
          setAnswered(false);
          setSelected(null);
          setResults([]);
          setHintLevel(0);
        } else {
          setError('Session not found.');
        }
      })
      .catch((err) => { logError('[skill-drill] fetch session', err); setError('This session didn\'t load. Check your internet and try again.'); })
      .finally(() => setLoading(false));
  }, [topicId, levelId]);

  // ── Answer handler ───────────────────────────────────────────────────────────
  const handleAnswer = useCallback((key: AnswerKey, isCorrect: boolean) => {
    if (answered) return;
    setSelected(key);
    setAnswered(true);
    setResults((prev) => [...prev, isCorrect]);
    if (isCorrect) {
      playCorrect();
    } else {
      playWrong();
      setHintLevel(1);
    }
  }, [answered, playCorrect, playWrong]);

  // ── Next question ────────────────────────────────────────────────────────────
  const handleNext = useCallback(() => {
    if (!activeSession) return;
    const nextIdx = currentIdx + 1;

    if (nextIdx >= activeSession.questions.length) {
      // Done — calculate score and save
      const score = results.filter(Boolean).length;
      const updated = saveSessionScore(topicId, levelId, activeSession.sessionNumber, score);
      setProgress(updated);
      logContentView('drill', `${topicId}:${levelId}`, true);

      if (score >= activeSession.masteryScore) {
        setShowConfetti(true);
        playLevelUp();
      } else if (score >= activeSession.passingScore) {
        playStreak();
      }
      setPhase('results');
    } else {
      setCurrentIdx(nextIdx);
      setAnswered(false);
      setSelected(null);
      setHintLevel(0);
    }
  }, [activeSession, currentIdx, results, topicId, levelId, playLevelUp, playStreak]);

  // ── Publish the question on screen for the Sparky widget ─────────────────────
  // SAFETY: the question, the choices and (once answered) the child's pick and
  // how it was marked. NEVER the correct answer.
  const liveQuestion =
    phase === 'drill' && !loading && !error && activeSession ? activeSession.questions[currentIdx] || null : null;
  const liveTopicName = topicInfo ? topicInfo.displayName : '';
  useEffect(() => {
    if (!liveQuestion) {
      clearScreenContext();
      return;
    }
    const opts = liveQuestion.options || [];
    const options: string[] = [];
    for (let i = 0; i < 4; i++) options.push(opts[i] && opts[i].text ? opts[i].text : '');
    const pickIndex = answered && selected ? 'ABCD'.indexOf(selected) : -1;
    publishScreenContext({
      screen: 'practice',
      topicName: liveTopicName || undefined,
      questionText: liveQuestion.questionText,
      options,
      chosen: pickIndex >= 0 ? options[pickIndex] : undefined,
      // The page marks the answer by comparing the pick with the key, so do the same here.
      outcome: answered && selected ? (selected === liveQuestion.correctAnswer ? 'right' : 'not yet') : undefined,
    });
  }, [liveQuestion, liveTopicName, answered, selected]);

  // Clear the context when leaving the page.
  useEffect(() => () => clearScreenContext(), []);

  // ── Level navigation ─────────────────────────────────────────────────────────
  // The levels this child is shown (made for their grade, with sessions). "Next"
  // and "previous" mean the neighbours in that list, and whether a level is open
  // is decided in src/lib/drillUnlock.ts, the same rule the hub uses.
  const allLevels = ['L1', 'L2', 'L3', 'L4', 'L5'];
  const availableLevels = availableDrillLevels(topicInfo ? topicInfo.levels : null);
  const shownIdx = availableLevels.indexOf(levelId);
  const prevLevel = shownIdx > 0 ? availableLevels[shownIdx - 1] : null;
  const nextLevel = shownIdx >= 0 && shownIdx < availableLevels.length - 1 ? availableLevels[shownIdx + 1] : null;

  // ── Render ───────────────────────────────────────────────────────────────────

  const levelInfo = topicInfo?.levels?.[levelId];
  const ll = levelMeta[levelId];
  const topicName = topicInfo?.displayName ?? topicId;
  const topicIcon = topicInfo?.icon ?? '📘';

  // Loading
  if (loading && phase === 'sessions') {
    return <SkillDrillLevelSkeleton />;
  }

  // The drill or session did not load
  if (error) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title={topicName} backHref="/practice/skill-drill" backLabel="Back to skill drills" />
        <div className="max-w-lg mx-auto px-4 pt-5">
          <EmptyState
            mood="thinking"
            title="That didn't load"
            line={error}
            action={{ label: 'Back to topics', href: '/practice/skill-drill' }}
          />
        </div>
      </div>
    );
  }

  const levelLine = `${ll?.emoji ?? ''} ${ll?.label ?? levelId}`.trim();

  // ── RESULTS PHASE ────────────────────────────────────────────────────────────
  if (phase === 'results' && activeSession) {
    const score = results.filter(Boolean).length;
    const total = activeSession.totalQuestions;
    const verdict = getVerdict(score, total, activeSession.passingScore, activeSession.masteryScore, activeSession.unlockNextLevel);
    const pct = Math.round((score / total) * 100);
    const ringLength = 2 * Math.PI * 58;
    const canGoUp = score >= 8 && !!nextLevel;
    const offersRetry = score < activeSession.masteryScore;

    return (
      <div className="min-h-screen bg-paper pb-24">
        {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}
        <PageHeader title={topicName} subtitle={`${levelLine} · Session ${activeSession.sessionNumber}`} />

        <div className="max-w-lg mx-auto px-4 pt-5 flex flex-col items-center gap-5">
          {/* Score circle (drawn in the verdict's text colour) */}
          <div
            className={`relative inline-flex items-center justify-center ${verdict.tone}`}
            role="img"
            aria-label={`${score} out of ${total}`}
          >
            <svg width="140" height="140" viewBox="0 0 140 140" aria-hidden="true">
              <circle cx="70" cy="70" r="58" className="stroke-line" strokeWidth="10" fill="none" />
              <circle
                cx="70" cy="70" r="58"
                stroke="currentColor"
                strokeWidth="10"
                fill="none"
                strokeDasharray={ringLength}
                strokeDashoffset={ringLength * (1 - pct / 100)}
                strokeLinecap="round"
                transform="rotate(-90 70 70)"
                style={{ transition: 'stroke-dashoffset 1s ease' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
              <span className="font-display text-display">{score}/{total}</span>
              <span className="text-caption text-ink-muted">{pct}%</span>
            </div>
          </div>

          {/* Verdict */}
          <div className="text-center space-y-1">
            <p className="text-3xl" aria-hidden="true">{verdict.emoji}</p>
            <h2 className={`text-heading ${verdict.tone}`}>{verdict.label}</h2>
          </div>

          {/* What this score reached */}
          <Card className="w-full space-y-2">
            <GoalRow goal="Pass (7/10)" reached={score >= 7} done="✓ Achieved" need={7 - score} />
            <GoalRow goal="Unlock next (8/10)" reached={score >= 8} done="🔓 Unlocked!" need={8 - score} />
            <GoalRow goal="Mastery (9/10)" reached={score >= 9} done="🏆 Mastered!" need={9 - score} />
          </Card>

          {/* One dot per question, in order */}
          <ol className="flex gap-2 justify-center flex-wrap list-none m-0 p-0" aria-label="Your answers, in order">
            {results.map((correct, i) => (
              <li
                key={i}
                className={`w-8 h-8 rounded-full flex items-center justify-center border-2 text-label font-extrabold ${
                  correct ? 'bg-success-soft border-success text-success' : 'bg-hint border-hint-ink text-hint-ink'
                }`}
              >
                <span aria-hidden="true">{correct ? '✓' : '·'}</span>
                <span className="sr-only">{correct ? 'Right' : 'Not yet'}</span>
              </li>
            ))}
          </ol>

          {/* Sparky */}
          <Card className="w-full flex items-start gap-3">
            <Sparky mood={verdict.mood} size={40} />
            <p className="text-label font-extrabold text-ink pt-1">
              {score >= 9
                ? 'Amazing! You truly mastered this level!'
                : score >= 8
                ? 'Great work! You unlocked the next level!'
                : score >= 7
                ? 'Nice job! Try again to unlock the next level!'
                : 'Keep practising! Every attempt makes you stronger!'}
            </p>
          </Card>

          {/* Actions: one main button (the next level once it is open, otherwise another go) */}
          <div className="flex flex-col gap-3 w-full">
            {canGoUp && nextLevel && (
              <Button full href={`/practice/skill-drill/${topicId}/${nextLevel}`}>
                <span aria-hidden="true">{levelMeta[nextLevel]?.emoji}</span> Next level →
              </Button>
            )}
            {offersRetry && (
              <Button variant={canGoUp ? 'secondary' : 'primary'} full onClick={() => startSession(activeSession.sessionNumber)}>
                Retry session →
              </Button>
            )}
            <Button
              variant="secondary"
              full
              onClick={() => {
                setPhase('sessions');
                setActiveSession(null);
              }}
            >
              Back to sessions
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── DRILL PHASE ──────────────────────────────────────────────────────────────
  if (phase === 'drill' && activeSession) {
    const drillSubtitle = `${levelLine} · Session ${activeSession.sessionNumber}`;

    if (loading) {
      return (
        <div className="min-h-screen bg-paper pb-24">
          <PageHeader title={topicName} subtitle={drillSubtitle} />
          <div className="max-w-lg mx-auto px-4 pt-5">
            <LoadingState rows={5} label="Getting your drill ready" />
          </div>
        </div>
      );
    }

    const q = activeSession.questions[currentIdx];
    const adapted = adaptQuestion(q, activeSession.sessionId);
    const totalQ = activeSession.questions.length;
    const progressPct = ((currentIdx + (answered ? 1 : 0)) / totalQ) * 100;
    const correctSoFar = results.filter(Boolean).length;
    const gotItRight = selected === adapted.correctAnswer;

    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader
          title={topicName}
          subtitle={drillSubtitle}
          onBack={() => {
            if (confirm('Quit this drill? Your progress for this session won\'t be saved.')) {
              setPhase('sessions');
              setActiveSession(null);
            }
          }}
          backLabel="Quit this drill"
          right={
            <span className="shrink-0 rounded-full bg-success text-card text-caption px-2.5 py-1">
              {correctSoFar}<span aria-hidden="true">✓</span>
              <span className="sr-only"> right so far</span>
            </span>
          }
        />

        <div className="max-w-lg mx-auto px-4 pt-4 flex flex-col">
          {/* Progress bar */}
          <div className="w-full ui-meter h-3 mb-2" aria-hidden="true">
            <div
              className="h-full rounded-full bg-action transition-[width] duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Question counter */}
          <p className="text-caption text-ink-muted mb-3 text-center">
            Question {currentIdx + 1} of {totalQ}
          </p>

          {/* Question card */}
          <QuestionCard
            question={adapted}
            answered={answered}
            selected={selected}
            onAnswer={handleAnswer}
          />

          {/* Feedback */}
          {answered && (
            <div className="mt-4 space-y-3">
              <div className={`rounded-card px-4 py-3 flex items-start gap-3 border-2 ${
                gotItRight ? 'bg-success-soft border-success' : 'bg-retry-soft border-retry'
              }`}>
                <Sparky mood={gotItRight ? 'celebrating' : 'encouraging'} size={40} />
                <p className={`text-label pt-1 ${gotItRight ? 'text-success' : 'text-retry'}`}>
                  {gotItRight
                    ? ['Great job!', 'You got it!', 'Excellent!', 'Well done!', 'Awesome!'][currentIdx % 5]
                    : "Not quite — let's look at the solution!"}
                </p>
              </div>

              {/* Misconception */}
              {selected && selected !== adapted.correctAnswer && (() => {
                const misconKey = `misconception${selected}` as keyof typeof adapted;
                const misconText = adapted[misconKey] as string;
                const correctIdx = ['A', 'B', 'C', 'D'].indexOf(adapted.correctAnswer);
                const correctText = adapted[`option${correctIdx + 1}` as keyof typeof adapted] as string;
                return misconText ? (
                  <MisconceptionPopup
                    text={misconText}
                    correctAnswer={adapted.correctAnswer}
                    correctText={correctText}
                  />
                ) : null;
              })()}

              {/* Hints */}
              {hintLevel > 0 && (
                <HintSystem
                  hint1={adapted.hint1}
                  hint2={adapted.hint2}
                  hint3={adapted.hint3}
                  level={hintLevel}
                  onLevelUp={setHintLevel}
                />
              )}

              {/* Steps */}
              {adapted.stepByStep.length > 0 && (
                <StepByStep steps={adapted.stepByStep} />
              )}

              {/* Next button */}
              <Button variant={gotItRight ? 'good' : 'primary'} full onClick={handleNext}>
                {currentIdx + 1 >= totalQ ? 'See results →' : 'Next →'}
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── SESSIONS LIST PHASE ──────────────────────────────────────────────────────
  const topicProgress = progress[topicId] ?? {};
  const levelProgress = topicProgress[levelId];
  const isUnlocked = isDrillLevelOpen(levelId, availableLevels, topicProgress);

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title={<><span aria-hidden="true">{topicIcon} </span>{topicName}</>}
        subtitle={`${levelLine} · ${levelInfo?.name ?? levelId}`}
        backHref="/practice/skill-drill"
        backLabel="Back to skill drills"
      />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        {/* Level tabs */}
        <nav aria-label="Levels" className="flex flex-wrap gap-2">
          {allLevels.map((lvl) => {
            const li = topicInfo?.levels?.[lvl];
            if (!li || li.sessionsAvailable === 0) return null;
            const lm = levelMeta[lvl];
            const isActive = lvl === levelId;
            const unlocked = isDrillLevelOpen(lvl, availableLevels, topicProgress);

            return (
              <Link
                key={lvl}
                href={unlocked ? `/practice/skill-drill/${topicId}/${lvl}` : '#'}
                aria-current={isActive ? 'page' : undefined}
                aria-disabled={unlocked ? undefined : true}
                className={`min-h-[48px] flex items-center gap-1.5 px-4 rounded-full border-2 shrink-0 text-label transition-colors ${
                  isActive
                    ? 'bg-action text-card font-extrabold border-ink'
                    : unlocked
                    ? 'bg-card text-ink border-line hover:border-ink'
                    : 'bg-soft text-ink-muted border-line cursor-not-allowed'
                }`}
                onClick={(e) => { if (!unlocked) e.preventDefault(); }}
              >
                <span aria-hidden="true">{lm?.emoji}</span>
                <span>{lm?.label}</span>
                {!unlocked && (
                  <>
                    <span aria-hidden="true">🔒</span>
                    <span className="sr-only">(locked)</span>
                  </>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Locked state */}
        {!isUnlocked && (
          <EmptyState
            mood="encouraging"
            title="This level is locked"
            line={`Score 8/10 or higher on the previous level to unlock ${ll?.label ?? 'this one'}!`}
            action={prevLevel
              ? { label: `Go to ${levelMeta[prevLevel]?.label ?? 'the level before'} →`, href: `/practice/skill-drill/${topicId}/${prevLevel}` }
              : undefined}
          />
        )}

        {/* Sessions */}
        {isUnlocked && (
          <>
            {/* Level description */}
            <Card className="flex items-start gap-3">
              <Sparky mood="happy" size={40} />
              <div>
                <p className="text-label font-extrabold text-ink">{ll?.description}</p>
                <p className="text-caption text-ink-muted mt-1">
                  {sessions.length} sessions &middot; 10 questions each &middot; Score 7+ to pass
                </p>
              </div>
            </Card>

            <ul className="space-y-3">
              {sessions.map((s) => {
                const sessionBest = levelProgress?.sessions?.[String(s.sessionNumber)] ?? 0;
                const attempted = sessionBest > 0;
                const passed = sessionBest >= s.passingScore;
                const mastered = sessionBest >= s.masteryScore;

                return (
                  <li key={s.sessionId}>
                    <ListRow
                      onClick={() => startSession(s.sessionNumber)}
                      emoji={mastered ? '★' : passed ? '✓' : String(s.sessionNumber)}
                      tileClass={
                        mastered ? 'bg-star text-ink'
                        : passed ? 'bg-success-soft text-success'
                        : attempted ? 'bg-hint text-hint-ink'
                        : 'bg-soft text-ink-muted'
                      }
                      title={`Session ${s.sessionNumber}`}
                      sub={`${s.totalQuestions} questions · ${attempted ? `Best: ${sessionBest}/${s.totalQuestions}` : 'Not tried yet'}`}
                      status={
                        mastered ? { label: 'Mastered', tone: 'success' }
                        : passed ? { label: 'Passed', tone: 'strong' }
                        : attempted ? { label: 'Retry', tone: 'hint' }
                        : { label: 'Start', tone: 'action' }
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
