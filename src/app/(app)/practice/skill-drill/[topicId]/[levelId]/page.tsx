'use client';

import { useEffect, useState, useCallback, type ReactNode } from 'react';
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
import { optionNote } from '@/lib/kindNote';
import { shownSteps } from '@/lib/drillHelp';
import NoSolutionNote from '@/components/practice/NoSolutionNote';
import AskSparkyButton from '@/components/shell/AskSparkyButton';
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
import IconButton from '@/components/ui/IconButton';
import Icon, { type IconName } from '@/components/ui/Icon';
import Note from '@/components/ui/Note';
import Panes from '@/components/ui/Panes';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import TopicSticker from '@/components/ui/TopicSticker';
import { WidePage } from '@/components/ui/PageColumn';
import { PRACTICE_STAGE_CLS } from '@/components/practice/SessionChrome';
import ScoreStamp from '@/components/tests/ScoreStamp';
import { masteryBand } from '@/lib/masteryBand';
import type { TopicFamily } from '@/data/topicColors';
import { drillTopicLook, LevelIcon } from '../../drillLook';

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
  if (score >= mastery) return { label: 'Mastered!', tone: 'text-success', icon: 'trophy' as IconName, mood: 'celebrating' as const };
  if (score >= unlock) return { label: 'Level unlocked!', tone: 'text-success', icon: 'unlock' as IconName, mood: 'celebrating' as const };
  if (score >= passing) return { label: 'Passed!', tone: 'text-success', icon: 'check' as IconName, mood: 'happy' as const };
  if (score >= total / 2) return { label: 'Almost there!', tone: 'text-hint-ink', icon: 'target' as IconName, mood: 'encouraging' as const };
  return { label: 'Keep practising!', tone: 'text-ink', icon: 'rocket' as IconName, mood: 'encouraging' as const };
}

/** One line of the "what this score reached" card. */
function GoalRow({ goal, reached, done, icon, need }: { goal: string; reached: boolean; done: string; icon: IconName; need: number }) {
  return (
    <div className="flex items-center justify-between gap-3 text-label font-bold min-h-[32px]">
      <span className="text-ink-muted">{goal}</span>
      {reached ? (
        <span className="inline-flex items-center gap-1 font-extrabold text-success [--icon-fill:transparent]">
          <Icon name={icon} size={18} /> {done}
        </span>
      ) : (
        <span className="font-extrabold text-ink-muted">{`Need ${need} more`}</span>
      )}
    </div>
  );
}

/** One square per question of the session, in order: a tick when right, a dot when not yet. */
function AnswerDots({ results }: { results: boolean[] }) {
  return (
    <ol className="flex gap-2 flex-wrap list-none m-0 p-0" aria-label="Your answers, in order">
      {results.map((correct, i) => (
        <li
          key={i}
          className={`w-9 h-9 rounded-[10px] flex items-center justify-center border-2 [--icon-fill:transparent] ${
            correct ? 'bg-success-soft border-success text-success' : 'bg-hint border-hint-ink text-hint-ink'
          }`}
        >
          <span aria-hidden="true" className="grid place-items-center">
            {correct ? <Icon name="check" size={18} /> : <span className="w-2 h-2 rounded-full bg-hint-ink" />}
          </span>
          <span className="sr-only">{correct ? 'Right' : 'Not yet'}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * The top of a drill question (the practice session's top bar): back, the
 * topic, how far through, and the count of right answers.
 */
function DrillTopBar({
  onBack, family, icon, title, subtitle, progress, right,
}: {
  onBack: () => void;
  family: TopicFamily;
  icon: IconName;
  title: string;
  subtitle: string;
  progress: ReactNode;
  right: ReactNode;
}) {
  return (
    <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 mb-4 tab:grid-cols-[auto_minmax(0,auto)_minmax(0,1fr)_auto] tab:gap-x-4 tab:mb-5">
      <IconButton label="Quit this drill" icon="back" onClick={onBack} />
      <div className="min-w-0 flex items-center gap-3 tab:max-w-[320px]">
        <span className="hidden tab:block flex-shrink-0">
          <TopicSticker family={family} icon={icon} size="sm" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-title text-ink leading-tight truncate" title={title}>{title}</h1>
          <p className="text-caption font-bold text-ink-muted truncate">{subtitle}</p>
        </div>
      </div>
      <div className="col-span-3 row-start-2 min-w-0 tab:col-span-1 tab:row-start-1 tab:col-start-3">
        {progress}
      </div>
      <div className="col-start-3 row-start-1 flex items-center gap-2 tab:col-start-4">
        {right}
      </div>
    </header>
  );
}

/** The session's track: questions done in indigo, the one on screen in highlighter, the rest blank. */
function DrillTrack({ total, currentIdx, answered }: { total: number; currentIdx: number; answered: boolean }) {
  const done = currentIdx + (answered ? 1 : 0);
  return (
    <div
      role="progressbar"
      aria-label="Session progress"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      className="grid items-center gap-1"
      style={{ gridTemplateColumns: `repeat(${Math.max(1, total)}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: total }, (_, i) => {
        const cls = i < done
          ? 'h-3 border-2 border-[color:var(--fill-outline)] bg-action'
          : i === currentIdx
            ? 'h-[18px] border-[2.5px] border-line-strong bg-hl'
            : 'h-3 border-2 border-line bg-card';
        return <span key={i} aria-hidden="true" className={`block rounded-full transition-colors duration-300 ${cls}`} />;
      })}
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
    // The same grade as the session list: session numbers count the sessions built for it.
    const grade = shellGrade !== null ? String(shellGrade) : (localStorage.getItem('mathspark_student_grade') || '4');
    fetch(`/api/skill-drills?topic=${topicId}&level=${levelId}&session=${sessionNum}&grade=${grade}`)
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
  }, [topicId, levelId, shellGrade]);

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
  // how it was marked. NEVER the correct answer. The question's bank id goes too:
  // the chat reads the question (and, once answered, its worked steps) from the
  // bank, never from this page. A served drill question has the bank's wording
  // (src/lib/drillBand.ts), so both say the same.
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
      questionId: liveQuestion.sourceId,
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
  const look = drillTopicLook(topicId);

  // Loading
  if (loading && phase === 'sessions') {
    return <SkillDrillLevelSkeleton />;
  }

  // The drill or session did not load
  if (error) {
    return (
      <WidePage className="min-h-screen pb-24 tab:pb-12">
        <PageHeader title={topicName} backHref="/practice/skill-drill" backLabel="Back to skill drills" />
        <div className="px-4 pt-5 tab:px-0 tab:pt-2 max-w-[560px]">
          <EmptyState
            mood="thinking"
            title="That didn't load"
            line={error}
            action={{ label: 'Back to topics', href: '/practice/skill-drill' }}
          />
        </div>
      </WidePage>
    );
  }

  const levelLine = ll?.label ?? levelId;

  // ── RESULTS PHASE ────────────────────────────────────────────────────────────
  if (phase === 'results' && activeSession) {
    const score = results.filter(Boolean).length;
    const total = activeSession.totalQuestions;
    const verdict = getVerdict(score, total, activeSession.passingScore, activeSession.masteryScore, activeSession.unlockNextLevel);
    const pct = Math.round((score / total) * 100);
    const canGoUp = score >= 8 && !!nextLevel;
    const offersRetry = score < activeSession.masteryScore;

    return (
      <WidePage className="min-h-screen pb-24 tab:pb-12">
        {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}
        <PageHeader title={topicName} subtitle={`${levelLine} · Session ${activeSession.sessionNumber}`} />

        <div className="px-4 pt-5 tab:px-0 tab:pt-2">
          <div className="max-w-[1100px]">
            <Panes
              main={
                <div className="grid gap-5">
                  {/* The score and what it means */}
                  <section aria-label="Your score" className="ui-card ui-card-pop p-6 grid justify-items-center gap-3 text-center">
                    <ScoreStamp band={masteryBand(pct).id} label={`${score} out of ${total}`}>
                      {score}/{total}
                    </ScoreStamp>
                    <p className="text-label font-bold text-ink-muted">{pct}%</p>
                    <h2 className={`font-display text-heading inline-flex items-center gap-2 ${verdict.tone}`}>
                      <Icon name={verdict.icon} size={30} tone="star" />
                      {verdict.label}
                    </h2>
                  </section>

                  {/* What this score reached */}
                  <Card className="w-full space-y-2">
                    <GoalRow goal="Pass (7/10)" reached={score >= 7} done="Achieved" icon="check" need={7 - score} />
                    <GoalRow goal="Unlock next (8/10)" reached={score >= 8} done="Unlocked!" icon="unlock" need={8 - score} />
                    <GoalRow goal="Mastery (9/10)" reached={score >= 9} done="Mastered!" icon="trophy" need={9 - score} />
                  </Card>
                </div>
              }
              side={
                <div className="grid gap-5">
                  <Card className="grid gap-3">
                    <p className="font-display text-title text-ink">Your answers</p>
                    <AnswerDots results={results} />
                  </Card>

                  <Note sparky={verdict.mood} sparkySize={56}>
                    {score >= 9
                      ? 'Amazing! You truly mastered this level!'
                      : score >= 8
                      ? 'Great work! You unlocked the next level!'
                      : score >= 7
                      ? 'Nice job! Try again to unlock the next level!'
                      : 'Keep practising! Every attempt makes you stronger!'}
                  </Note>

                  {/* Actions: one main button (the next level once it is open, otherwise another go) */}
                  <div className="flex flex-col gap-3 w-full">
                    {canGoUp && nextLevel && (
                      <Button full icon={<LevelIcon levelId={nextLevel} size={24} />} iconEnd="arrow-right" href={`/practice/skill-drill/${topicId}/${nextLevel}`}>
                        Next level
                      </Button>
                    )}
                    {offersRetry && (
                      <Button variant={canGoUp ? 'secondary' : 'primary'} full icon="replay" onClick={() => startSession(activeSession.sessionNumber)}>
                        Retry session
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
              }
            />
          </div>
        </div>
      </WidePage>
    );
  }

  // ── DRILL PHASE ──────────────────────────────────────────────────────────────
  if (phase === 'drill' && activeSession) {
    const drillSubtitle = `${levelLine} · Session ${activeSession.sessionNumber}`;

    if (loading) {
      return (
        <WidePage className="min-h-screen pb-24 tab:pb-12">
          <PageHeader title={topicName} subtitle={drillSubtitle} />
          <div className="px-4 pt-5 tab:px-0 tab:pt-2 max-w-[760px]">
            <LoadingState rows={5} label="Getting your drill ready" />
          </div>
        </WidePage>
      );
    }

    const q = activeSession.questions[currentIdx];
    const adapted = adaptQuestion(q, activeSession.sessionId);
    const totalQ = activeSession.questions.length;
    const correctSoFar = results.filter(Boolean).length;
    const gotItRight = selected === adapted.correctAnswer;
    // Only real steps are a solution: never promise one that is only a letter.
    const solutionSteps = shownSteps(adapted.stepByStep);

    const quit = () => {
      if (confirm('Quit this drill? Your progress for this session won\'t be saved.')) {
        setPhase('sessions');
        setActiveSession(null);
      }
    };

    // After an answer: Sparky's line, the common mistake, the hints and the steps, in the question's card.
    const afterAnswer = answered ? (
      <div className="grid gap-3">
        <div className={`rounded-card px-4 py-3 flex items-center gap-3 border-2 ${
          gotItRight ? 'bg-success-soft border-success' : 'bg-retry-soft border-retry'
        }`}>
          <Sparky mood={gotItRight ? 'celebrating' : 'encouraging'} size={48} />
          <p role="status" className={`text-body font-extrabold ${gotItRight ? 'text-success' : 'text-retry'}`}>
            {gotItRight
              ? ['Great job!', 'You got it!', 'Excellent!', 'Well done!', 'Awesome!'][currentIdx % 5]
              : solutionSteps.length > 0
              ? "Not quite — let's look at the solution!"
              : "Not quite — let's think about this together!"}
          </p>
        </div>

        {/* Misconception */}
        {selected && selected !== adapted.correctAnswer && (() => {
          // The popup shows the answer too, so the note is gated as revealed.
          const misconText = optionNote(adapted, selected, true);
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

        {/* Steps, or (with nothing worked to show) a kind line and the way to Sparky */}
        {solutionSteps.length > 0 ? (
          <StepByStep steps={solutionSteps} />
        ) : !gotItRight ? (
          <NoSolutionNote />
        ) : null}
      </div>
    ) : undefined;

    return (
      <WidePage className="min-h-screen px-4 pt-4 pb-[calc(24px_+_var(--shell-bottom,0px))] tab:px-0 tab:pt-7 tab:pb-10">
        <div className="mx-auto w-full max-w-[1320px]">
          <DrillTopBar
            onBack={quit}
            family={look.family}
            icon={look.icon}
            title={topicName}
            subtitle={drillSubtitle}
            progress={
              <div className="min-w-0">
                <DrillTrack total={totalQ} currentIdx={currentIdx} answered={answered} />
                <p className="mt-1 whitespace-nowrap text-caption font-extrabold text-ink-muted">
                  Question {currentIdx + 1} of {totalQ}
                </p>
              </div>
            }
            right={
              <>
              <AskSparkyButton compact />
              <span className="inline-flex items-center gap-1.5 min-h-[48px] px-3 rounded-control border-outline border-line shadow-card bg-card text-label font-extrabold text-ink whitespace-nowrap">
                <Icon name="check" size={20} tone="success" />
                {correctSoFar}
                <span className="sr-only"> right so far</span>
              </span>
              </>
            }
          />

          <Stage
            className={PRACTICE_STAGE_CLS}
            stage={
              <QuestionCard
                stage
                question={adapted}
                answered={answered}
                selected={selected}
                onAnswer={handleAnswer}
                hideTopicChip
                footerSlot={afterAnswer}
              />
            }
            footer={answered ? (
              <ActionBar aria-label="Drill actions">
                <Button variant={gotItRight ? 'good' : 'primary'} className="flex-1 tab:flex-none tab:min-w-[220px]" iconEnd="arrow-right" onClick={handleNext}>
                  {currentIdx + 1 >= totalQ ? 'See results' : 'Next'}
                </Button>
              </ActionBar>
            ) : undefined}
            side={
              <div className="grid gap-4 content-start tab:grid-cols-2 tab:items-start min-[1180px]:grid-cols-1">
                {ll?.description ? (
                  <Note sparky={answered ? (gotItRight ? 'cheering' : 'kind') : 'thinking'} sparkySize={56}>
                    {ll.description}
                  </Note>
                ) : null}
                <section aria-label="This session" className="bg-card border-2 border-line rounded-card p-4 grid gap-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-display text-title text-ink">Session {activeSession.sessionNumber}</p>
                    <p className="text-caption font-bold text-ink-muted">Score 7+ to pass</p>
                  </div>
                  {results.length > 0 ? (
                    <AnswerDots results={results} />
                  ) : (
                    <p className="text-label font-bold text-ink-muted">{totalQ} questions</p>
                  )}
                </section>
              </div>
            }
          />
        </div>
      </WidePage>
    );
  }

  // ── SESSIONS LIST PHASE ──────────────────────────────────────────────────────
  const topicProgress = progress[topicId] ?? {};
  const levelProgress = topicProgress[levelId];
  const isUnlocked = isDrillLevelOpen(levelId, availableLevels, topicProgress);

  return (
    <WidePage className="min-h-screen pb-24 tab:pb-12">
      <PageHeader
        title={topicName}
        subtitle={`${levelLine} · ${levelInfo?.name ?? levelId}`}
        backHref="/practice/skill-drill"
        backLabel="Back to skill drills"
      />

      <div className="px-4 pt-5 tab:px-0 tab:pt-2">
        <div className="max-w-[1240px] grid gap-6">
          {/* The topic, and its levels */}
          <div className="flex flex-wrap items-center gap-4">
            <TopicSticker family={look.family} icon={look.icon} size="md" className="hidden tab:inline-grid" />
            <nav aria-label="Levels" className="flex flex-wrap gap-2 min-w-0">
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
                    className={`min-h-[48px] flex items-center gap-1.5 px-4 rounded-full border-2 shrink-0 text-label font-extrabold transition-colors ${
                      isActive
                        ? 'bg-action text-card border-[color:var(--fill-outline)] shadow-hard-xs [--icon-fill:transparent]'
                        : unlocked
                        ? 'bg-card text-ink border-line hover:border-line-strong'
                        : 'bg-soft text-ink-muted border-line border-dashed cursor-not-allowed [--icon-fill:transparent]'
                    }`}
                    onClick={(e) => { if (!unlocked) e.preventDefault(); }}
                  >
                    <LevelIcon levelId={lvl} />
                    <span>{lm?.label}</span>
                    {!unlocked && (
                      <>
                        <Icon name="lock" size={16} />
                        <span className="sr-only">(locked)</span>
                      </>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Locked state */}
          {!isUnlocked && (
            <div className="max-w-[560px]">
              <EmptyState
                icon="lock"
                title="This level is locked"
                line={`Score 8/10 or higher on the previous level to unlock ${ll?.label ?? 'this one'}!`}
                action={prevLevel
                  ? { label: `Go to ${levelMeta[prevLevel]?.label ?? 'the level before'}`, href: `/practice/skill-drill/${topicId}/${prevLevel}` }
                  : undefined}
              />
            </div>
          )}

          {/* No sessions yet for this level */}
          {isUnlocked && sessions.length === 0 && (
            <div className="max-w-[560px]">
              <EmptyState
                mood="thinking"
                title="No sessions here yet"
                line="Sparky is still writing the questions for this level. Pick another drill for now!"
                action={{ label: 'Back to skill drills', href: '/practice/skill-drill' }}
              />
            </div>
          )}

          {/* Sessions */}
          {isUnlocked && sessions.length > 0 && (
            <div className="grid gap-6 lap:grid-cols-[minmax(0,1fr)_340px] lap:items-start lap:gap-8">
              {/* What this level is (beside the sessions on a laptop) */}
              <div className="lap:col-start-2 lap:row-start-1 tab:max-w-[560px] lap:max-w-none">
                <Note sparky="hello" sparkySize={56}>
                  {ll?.description}
                  <span className="block mt-1 text-label font-bold">
                    {sessions.length} sessions &middot; 10 questions each &middot; Score 7+ to pass
                  </span>
                </Note>
              </div>

              <ul className="grid grid-cols-1 gap-3 tab:grid-cols-2 tab:gap-4 lap:grid-cols-1 lap:max-w-[720px] lap:col-start-1 lap:row-start-1">
                {sessions.map((s) => {
                  const sessionBest = levelProgress?.sessions?.[String(s.sessionNumber)] ?? 0;
                  const attempted = sessionBest > 0;
                  const passed = sessionBest >= s.passingScore;
                  const mastered = sessionBest >= s.masteryScore;

                  return (
                    <li key={s.sessionId} className="min-w-0 flex [&>*]:flex-1">
                      <ListRow
                        onClick={() => startSession(s.sessionNumber)}
                        icon={
                          mastered ? 'star'
                          : passed ? 'check'
                          : <span className="font-display text-title leading-none">{s.sessionNumber}</span>
                        }
                        tileClass={
                          mastered ? 'bg-star text-ink'
                          : passed ? 'bg-success-soft text-success'
                          : attempted ? 'bg-hint text-hint-ink'
                          : 'bg-soft text-ink'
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
            </div>
          )}
        </div>
      </div>
    </WidePage>
  );
}
