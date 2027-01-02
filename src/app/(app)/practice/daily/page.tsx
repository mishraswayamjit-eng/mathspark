'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import QuestionCard from '@/components/QuestionCard';
import HintSystem from '@/components/HintSystem';
import StepByStep from '@/components/StepByStep';
import Sparky from '@/components/Sparky';
import Confetti from '@/components/Confetti';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import Icon from '@/components/ui/Icon';
import Note from '@/components/ui/Note';
import Stamp from '@/components/ui/Stamp';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import { WidePage } from '@/components/ui/PageColumn';
import StreakCounter from '@/components/progress/StreakCounter';
import { useSounds } from '@/hooks/useSounds';
import {
  loadTodaysChallenge,
  submitDailyChallenge,
  getCurrentMonthTheme,
  saveChallengeResult,
  getTodaysChallengeResult,
  type DailyChallenge,
  type ChallengeResult,
  type ChallengeOutcome,
} from '@/lib/challenge-selector';
import { getStreakMilestone } from '@/lib/dailyChallenge';
import type { Question, AnswerKey, StepItem } from '@/types';
import { usageDayKey } from '@/lib/sharedUtils';
import { publishScreenContext, clearScreenContext } from '@/lib/sparkyContext';
import DailySkeleton from './DailySkeleton';
import { PRACTICE_STAGE_CLS } from '@/components/practice/SessionChrome';
import { DAILY_XP_ALL_EARNED_LINE } from '@/lib/xpCapNote';
import { optionNote } from '@/lib/kindNote';
import AskSparkyButton from '@/components/shell/AskSparkyButton';
import { TOPIC_TREE } from '@/data/topicTree';

// The chip on the question names the topic. A stored question carries the topic's id
// ("gr5_placevalue"), which is never shown to a child: show the topic's name.
const TOPIC_NAMES = new Map(TOPIC_TREE.map((node) => [node.id, node.name]));

// ── Adapt JSON question → QuestionCard's Question type ───────────────────────

function adaptQuestion(
  cq: DailyChallenge['questions'][number],
  challengeId: string,
): Question {
  const opts = cq.options ?? [];
  const difficulty = cq.difficulty === 'Easy' || cq.difficulty === 'Hard' ? cq.difficulty : 'Medium';
  const q: Question = {
    id: cq.sourceId || `${challengeId}_Q${cq.questionNumber}`,
    topicId: cq.topicBucket ?? '',
    subTopic: TOPIC_NAMES.get(cq.topicBucket ?? '') ?? cq.topicBucket ?? '',
    difficulty,
    questionText: cq.questionText,
    questionLatex: cq.questionLatex ?? '',
    option1: opts[0]?.text ?? '',
    option2: opts[1]?.text ?? '',
    option3: opts[2]?.text ?? '',
    option4: opts[3]?.text ?? '',
    correctAnswer: (cq.correctAnswer ?? 'A') as AnswerKey,
    hint1: cq.hints?.[0] ?? '',
    hint2: cq.hints?.[1] ?? '',
    hint3: cq.hints?.[2] ?? '',
    stepByStep: (cq.stepByStep ?? []).map((s) => ({
      step: s.step,
      text: s.text,
      latex: s.latex,
    })) as StepItem[],
    // The notes come with the grades built from the bank; the screen shows one only
    // through the kind-note gate (optionNote).
    misconceptionA: cq.misconceptions?.A ?? '',
    misconceptionB: cq.misconceptions?.B ?? '',
    misconceptionC: cq.misconceptions?.C ?? '',
    misconceptionD: cq.misconceptions?.D ?? '',
    source: 'daily_challenge',
  };
  // The figure and narration, when the server sent them (Grades 3, 4 and 5).
  if (cq.visual) q.visual = cq.visual;
  if (cq.speech) q.speech = cq.speech;
  if (cq.voiceSigs) q.voiceSigs = cq.voiceSigs;
  return q;
}

// ── Score-based Sparky messages ──────────────────────────────────────────────

function scoreMessage(score: number, total: number): { text: string; mood: 'happy' | 'celebrating' | 'encouraging' } {
  const pct = total > 0 ? (score / total) * 100 : 0;
  if (pct === 100) return { text: 'PERFECT! You nailed every single one! 🌟', mood: 'celebrating' };
  if (pct >= 80) return { text: 'Amazing work! You really know your stuff! 🎉', mood: 'celebrating' };
  if (pct >= 60) return { text: 'Nice effort! Keep it up and you\'ll master this! 💪', mood: 'happy' };
  if (pct >= 40) return { text: 'Good start! Every question you practise makes you stronger! 🌱', mood: 'encouraging' };
  return { text: 'Keep going! Practice makes progress. Come back tomorrow for a new one! 💪', mood: 'encouraging' };
}

/** The line under the score that says what the server paid. */
function xpLine(outcome: ChallengeOutcome): string {
  if (outcome.xpAwarded > 0) return `+${outcome.xpAwarded} XP`;
  if (outcome.alreadyCompleted) return 'You had already finished today\'s challenge, so the XP was earned earlier.';
  if (outcome.score > 0) return DAILY_XP_ALL_EARNED_LINE;
  return '';
}

const PRAISE = ['Great job! ⭐', 'You got it! 🎯', 'Excellent! 🧠', 'Well done! 🌟', 'Awesome! 🎉'];

// ── Main Component ───────────────────────────────────────────────────────────

export default function DailyChallengePage() {
  const { playCorrect, playWrong, playStreak, playLevelUp } = useSounds();

  // ── State ──────────────────────────────────────────────────────────────────
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [challenge, setChallenge] = useState<DailyChallenge | null>(null);
  const [monthTheme, setMonthTheme] = useState('');
  const [grade, setGrade] = useState<number | null>(null);
  const [resting, setResting] = useState(false);

  // Quiz state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [selected, setSelected] = useState<AnswerKey | null>(null);
  const [picks, setPicks] = useState<AnswerKey[]>([]);
  const [hintLevel, setHintLevel] = useState(0);
  const [isCorrect, setIsCorrect] = useState(false);

  // Completion state. The streak, the score and the XP all come from the server.
  const [phase, setPhase] = useState<'quiz' | 'saving' | 'saveFailed' | 'stale' | 'done' | 'already'>('quiz');
  const [prevResult, setPrevResult] = useState<ChallengeResult | null>(null);
  const [streakDays, setStreakDays] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<ChallengeOutcome | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [showMiniConfetti, setShowMiniConfetti] = useState(false);
  const [newMilestone, setNewMilestone] = useState<string | null>(null);
  const sendingRef = useRef(false);

  // ── Load data ──────────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function init() {
      const loaded = await loadTodaysChallenge();
      if (cancelled) return;

      if (loaded.kind === 'unavailable') {
        setError('We could not get today\'s challenge just now. Let\'s try again!');
      } else if (loaded.kind === 'none') {
        setGrade(loaded.grade);
      } else if (loaded.kind === 'rest') {
        setResting(true);
      } else {
        const data = loaded.data;
        setGrade(data.grade);
        setStreakDays(data.streak);
        setMonthTheme(getCurrentMonthTheme(data.meta));
        if (data.completedToday) {
          // The score is kept on this device only; the server keeps "done".
          const local = getTodaysChallengeResult();
          setPrevResult(local && local.challengeId === data.challenge.challengeId ? local : null);
          setPhase('already');
        } else {
          setChallenge(data.challenge);
        }
      }
      setLoading(false);
    }

    init();
    return () => { cancelled = true; };
  }, []);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleAnswer = useCallback((key: AnswerKey, correct: boolean) => {
    if (answered) return;
    setSelected(key);
    setAnswered(true);
    setIsCorrect(correct);
    setPicks((prev) => [...prev, key]);
    if (correct) {
      playCorrect();
      setShowMiniConfetti(true);
    } else {
      playWrong();
      setHintLevel(1);
    }
  }, [answered, playCorrect, playWrong]);

  /** Send the answers to be marked; the server pays the XP and counts the day. */
  const finish = useCallback(async (toSend: AnswerKey[]) => {
    if (!challenge || sendingRef.current) return;
    sendingRef.current = true;
    setPhase('saving');
    const sent = await submitDailyChallenge(challenge.challengeId, toSend);
    sendingRef.current = false;

    if (sent.kind === 'stale') {
      setPhase('stale');
      return;
    }
    if (sent.kind === 'unavailable') {
      setPhase('saveFailed');
      return;
    }

    const result = sent.outcome;
    setOutcome(result);
    setStreakDays(result.streak);
    if (!result.alreadyCompleted) setNewMilestone(getStreakMilestone(result.streak));

    saveChallengeResult({
      date: usageDayKey().toISOString().slice(0, 10), // the India-time date
      grade: grade ?? challenge.grade,
      challengeId: challenge.challengeId,
      score: result.score,
      total: result.total,
    });

    if (result.score >= 4) {
      setShowConfetti(true);
      playLevelUp();
    } else if (result.score >= 3) {
      playStreak();
    }
    setPhase('done');
  }, [challenge, grade, playLevelUp, playStreak]);

  const handleNext = useCallback(() => {
    if (!challenge) return;
    const nextIdx = currentIdx + 1;

    if (nextIdx >= challenge.questions.length) {
      void finish(picks);
    } else {
      setCurrentIdx(nextIdx);
      setAnswered(false);
      setSelected(null);
      setIsCorrect(false);
      setHintLevel(0);
    }
  }, [challenge, currentIdx, picks, finish]);

  // ── Publish the question on screen for the Sparky widget ───────────────────
  // SAFETY: the question, the choices and (once answered) the child's pick and
  // how it was marked. NEVER the correct answer.
  const liveQuestion =
    phase === 'quiz' && !loading && !error && challenge ? challenge.questions[currentIdx] || null : null;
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
      // A bank question (Grades 3-5, the ones that come with their notes): the chat reads
      // it, and once answered its verified steps, from the bank by id. A stored copy
      // (other grades) is described by its words only.
      questionId: liveQuestion.misconceptions && liveQuestion.sourceId ? liveQuestion.sourceId : undefined,
      topicName: 'Daily Challenge',
      questionText: liveQuestion.questionText,
      options,
      chosen: pickIndex >= 0 ? options[pickIndex] : undefined,
      outcome: answered ? (isCorrect ? 'right' : 'not yet') : undefined,
    });
  }, [liveQuestion, answered, selected, isCorrect]);

  // Clear the context when leaving the page.
  useEffect(() => () => clearScreenContext(), []);

  // ── Loading and "could not load" states ────────────────────────────────────
  if (loading) {
    return <DailySkeleton />;
  }

  if (error) {
    return (
      <CenteredMoment mood="thinking">
        <p className="text-body text-ink font-bold">{error}</p>
        <div className="grid gap-3 w-full max-w-sm">
          <Button full onClick={() => window.location.reload()}>Try again</Button>
          <Button variant="secondary" full href="/home">Back to Home</Button>
        </div>
      </CenteredMoment>
    );
  }

  // ── Sending the answers ────────────────────────────────────────────────────
  if (phase === 'saving') {
    return (
      <CenteredMoment mood="thinking" status>
        <p className="text-body font-bold text-ink-muted animate-pulse">Adding up your score...</p>
      </CenteredMoment>
    );
  }

  if (phase === 'saveFailed') {
    return (
      <CenteredMoment mood="encouraging">
        <p className="text-body text-ink font-bold">
          We could not save your challenge just now. Your answers are safe here. Let&apos;s try again!
        </p>
        <div className="grid gap-3 w-full max-w-sm">
          <Button full onClick={() => void finish(picks)}>Try again</Button>
          <Button variant="secondary" full href="/home">Back to Home</Button>
        </div>
      </CenteredMoment>
    );
  }

  if (phase === 'stale') {
    return (
      <CenteredMoment mood="happy">
        <p className="text-body text-ink font-bold">
          A fresh challenge is ready for you. Let&apos;s play it!
        </p>
        <div className="grid gap-3 w-full max-w-sm">
          <Button full onClick={() => window.location.reload()}>Play today&apos;s challenge</Button>
          <Button variant="secondary" full href="/home">Back to Home</Button>
        </div>
      </CenteredMoment>
    );
  }

  // ── Already completed today ────────────────────────────────────────────────
  if (phase === 'already') {
    return (
      <WidePage className="min-h-screen px-4 pt-8 pb-[calc(32px_+_var(--shell-bottom,0px))] tab:px-0 tab:pb-8">
        <div className="mx-auto w-full max-w-[1100px] grid gap-5 tab:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] tab:gap-7 tab:items-start">
          <div className="ui-card ui-card-pop p-6 tab:p-8 grid justify-items-center gap-3 text-center">
            <Stamp tone="success" icon="check">Done</Stamp>
            <h1 className="font-display text-heading tab:text-display text-ink">
              Today&apos;s Daily Challenge is done!
            </h1>
            {prevResult && (
              <p className="text-body font-bold text-ink-muted">
                You scored <span className="font-extrabold text-success">{prevResult.score}/{prevResult.total}</span>
              </p>
            )}
          </div>

          <div className="grid gap-4">
            {streakDays !== null && <StreakCounter days={streakDays} />}

            <Note sparky="happy" sparkySize={56}>
              Come back tomorrow for a fresh challenge!
            </Note>

            {monthTheme && (
              <span className="justify-self-start rounded-full bg-soft px-4 py-1.5 border-outline border-line text-caption font-extrabold text-ink">
                {monthTheme}
              </span>
            )}

            <div className="grid gap-3 w-full mt-1">
              <Button href="/home" full icon="home">Back to Home</Button>
              <Button href="/practice" variant="secondary" full icon="practise">Practise more</Button>
            </div>
          </div>
        </div>
      </WidePage>
    );
  }

  // ── Done screen (just completed): everything here is what the server said ──
  if (phase === 'done' && outcome) {
    const { score, total } = outcome;
    const { text: sparkyText, mood } = scoreMessage(score, total);
    const earned = xpLine(outcome);

    return (
      <WidePage className="min-h-screen px-4 pt-8 pb-[calc(32px_+_var(--shell-bottom,0px))] tab:px-0 tab:pb-8 animate-stage-crossfade">
        {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}

        <div className="mx-auto w-full max-w-[1100px] grid gap-5 tab:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] tab:gap-7 tab:items-start">
          <div className="ui-card ui-card-pop p-6 tab:p-8 grid justify-items-center gap-4 text-center">
            {/* Sparky celebrating */}
            <div className="animate-sparky-dance">
              <Sparky mood={mood} size={100} />
            </div>

            {/* Score */}
            <div className="space-y-2">
              <div className={`font-display text-board leading-none ${score >= 3 ? 'text-success' : 'text-ink'}`}>
                {score}/{total}
              </div>
              <p className="text-body font-bold text-ink-muted">
                {score === total ? 'Perfect score!' : `${score} correct`}
              </p>
              {earned && (
                outcome.xpAwarded > 0 ? (
                  <Stamp tone="star" icon="star" className="text-label">{earned}</Stamp>
                ) : (
                  <p className="text-label font-bold text-ink-muted">{earned}</p>
                )
              )}
            </div>

            {/* Result dots */}
            <ul className="flex gap-2 justify-center" aria-label="How each question went">
              {outcome.results.map((correct, i) => (
                <li
                  key={i}
                  aria-label={`Question ${i + 1}: ${correct ? 'got it' : 'not yet'}`}
                  className={`w-9 h-9 rounded-full flex items-center justify-center border-2 font-extrabold text-body ${
                    correct ? 'bg-success-soft border-success text-success' : 'bg-retry-soft border-retry text-retry'
                  }`}
                >
                  {correct ? <Icon name="check" size={18} tone="none" /> : <span aria-hidden="true">·</span>}
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-4">
            {/* Milestone */}
            {newMilestone && (
              <div className="bg-star rounded-card px-5 py-3 border-2 border-[color:var(--fill-outline)] shadow-hard-sm text-center animate-pop-in">
                <p className="text-title font-extrabold text-ink">{newMilestone}</p>
                <p className="text-caption font-extrabold text-ink mt-0.5">New milestone unlocked!</p>
              </div>
            )}

            {/* Streak */}
            <StreakCounter days={outcome.streak} />

            {/* Sparky message */}
            <Note sparky={mood} sparkySize={56}>{sparkyText}</Note>

            {/* Fun fact */}
            {challenge?.funFact && (
              <div className="bg-card rounded-card px-4 py-3 border-outline border-line shadow-card w-full">
                <p className="text-label font-extrabold text-ink-muted mb-1 inline-flex items-center gap-1.5">
                  <Icon name="lightbulb" size={20} tone="hint" /> Fun fact
                </p>
                <p className="text-body font-semibold text-ink">{challenge.funFact}</p>
              </div>
            )}

            {/* Actions */}
            <div className="grid gap-3 w-full mt-1">
              <Button href="/home" full icon="home">Back to Home</Button>
            </div>
          </div>
        </div>
      </WidePage>
    );
  }

  // ── Today's questions cannot be served: come back tomorrow ────────────────
  if (resting) {
    return (
      <CenteredMoment mood="happy">
        <h1 className="font-display text-heading text-ink">Daily Challenge</h1>
        <p className="text-body text-ink font-bold">
          Today&apos;s challenge is having a rest. Come back tomorrow for a fresh one!
        </p>
        <div className="grid gap-3 w-full max-w-sm">
          <Button href="/practice" full icon="practise">Practise instead</Button>
          <Button variant="secondary" full href="/home">Back to Home</Button>
        </div>
      </CenteredMoment>
    );
  }

  // ── Quiz in progress ──────────────────────────────────────────────────────
  if (!challenge) {
    return (
      <CenteredMoment mood="thinking">
        <p className="text-body text-ink-muted font-bold">
          {grade !== null
            ? `There is no daily challenge for Grade ${grade} today.`
            : 'There is no daily challenge today.'}
        </p>
        <Button href="/home">Back to Home</Button>
      </CenteredMoment>
    );
  }

  const currentQuestion = challenge.questions[currentIdx];
  const adaptedQuestion = adaptQuestion(currentQuestion, challenge.challengeId);
  const totalQ = challenge.questions.length;
  const doneCount = currentIdx + (answered ? 1 : 0);
  const isLast = currentIdx + 1 >= totalQ;
  const mistakeNote = answered && !isCorrect ? optionNote(adaptedQuestion, selected, true) : '';

  // The same stage as a practice session (practice.html): the question card on
  // the stage, the answer panel inside it once answered, the one button that
  // moves on in an ActionBar (fixed at the bottom on a phone, under the stage
  // from `tab`), and Sparky's note, the streak and the month's theme in the side pane.
  return (
    <WidePage className="min-h-screen px-4 pt-4 pb-[calc(24px_+_var(--shell-bottom,0px))] tab:px-0 tab:pt-7 tab:pb-10">
      <div className="mx-auto w-full max-w-[1320px]">
      {/* Mini confetti on correct */}
      {showMiniConfetti && <Confetti variant="mini" onDone={() => setShowMiniConfetti(false)} />}

      {/* Header: back, the title, the progress */}
      <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 mb-4 tab:grid-cols-[auto_minmax(0,auto)_minmax(0,1fr)] tab:gap-x-4 tab:mb-5">
        <IconButton label="Back to practice" icon="back" href="/practice" />
        <div className="min-w-0 flex items-center gap-2">
          <Icon name="calendar" size={28} tone="star" className="hidden tab:block" />
          <h1 className="font-display text-title tab:text-heading text-ink truncate">Daily Challenge</h1>
        </div>
        {streakDays !== null && (
          <div className="col-start-3 row-start-1 tab:hidden">
            <StreakCounter days={streakDays} compact />
          </div>
        )}
        <div className="col-span-3 row-start-2 min-w-0 tab:col-span-1 tab:row-start-1 tab:col-start-3">
          {/* The progress: one segment per question */}
          <div className="grid items-center gap-1" style={{ gridTemplateColumns: `repeat(${Math.max(1, totalQ)}, minmax(0, 1fr))` }} aria-hidden="true">
            {Array.from({ length: totalQ }, (_, i) => (
              <span
                key={i}
                className={`block rounded-full ${
                  i < doneCount
                    ? 'h-3 border-2 border-[color:var(--fill-outline)] bg-action [box-shadow:var(--practice-track-done-edge)]'
                    : i === currentIdx
                      ? 'h-[18px] border-[length:var(--practice-track-now-outline)] border-line-strong bg-hl [box-shadow:var(--practice-track-now-edge)]'
                      : 'h-3 border-[length:var(--practice-track-outline)] border-line bg-[color:var(--practice-track-rest)]'
                }`}
              />
            ))}
          </div>
          <p className="mt-1 text-caption font-extrabold text-ink-muted">
            Question {currentIdx + 1} of {totalQ}
          </p>
        </div>
      </header>

      <Stage
        className={PRACTICE_STAGE_CLS}
        stage={
          <QuestionCard
            stage
            question={adaptedQuestion}
            answered={answered}
            selected={selected}
            onAnswer={handleAnswer}
            footerSlot={answered ? (
              <div
                className={`rounded-card border-outline p-4 tab:p-5 grid gap-3 animate-card-pop ${
                  isCorrect ? 'bg-success-soft border-success/40' : 'bg-retry-soft border-retry/40'
                }`}
              >
                {isCorrect ? (
                  <div className="flex items-center gap-3">
                    <div className="animate-sparky-dance flex-shrink-0">
                      <Sparky mood="celebrating" size={52} />
                    </div>
                    <p role="status" className="flex-1 font-display text-title tab:text-heading text-[color:var(--practice-line-good)]">{PRAISE[currentIdx % PRAISE.length]}</p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0">
                        <Sparky mood="encouraging" size={52} />
                      </div>
                      <p role="status" className="flex-1 font-display text-title tab:text-heading text-[color:var(--practice-line-retry)]">
                        Not quite! Let&apos;s think about this together.
                      </p>
                    </div>

                    {/* The note for the choice picked, when a real one exists (the right answer is ticked) */}
                    {mistakeNote && (
                      <div className="ui-hint">
                        <p className="text-caption font-extrabold mb-0.5 inline-flex items-center gap-1"><Icon name="hint" size={16} tone="hint" /> Common mistake</p>
                        <p className="text-label">{mistakeNote}</p>
                      </div>
                    )}

                    {/* Hints */}
                    {hintLevel > 0 && (
                      <HintSystem
                        hint1={adaptedQuestion.hint1}
                        hint2={adaptedQuestion.hint2}
                        hint3={adaptedQuestion.hint3}
                        level={hintLevel}
                        onLevelUp={setHintLevel}
                      />
                    )}

                    {/* Step by step */}
                    {adaptedQuestion.stepByStep.length > 0 && (
                      <StepByStep steps={adaptedQuestion.stepByStep} />
                    )}
                  </>
                )}
              </div>
            ) : undefined}
          />
        }
        footer={answered ? (
          <ActionBar aria-label="Question actions">
            <AskSparkyButton compact />
            <Button
              variant={isCorrect ? 'good' : 'primary'}
              iconEnd="arrow-right"
              className="flex-1 tab:flex-none tab:min-w-[200px]"
              onClick={handleNext}
            >
              {isCorrect ? (isLast ? 'See results' : 'Next') : (isLast ? 'See results' : 'Got it')}
            </Button>
          </ActionBar>
        ) : undefined}
        side={
          <div className="grid gap-4 tab:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] tab:items-start min-[1180px]:grid-cols-1">
            <Note sparky="hello" sparkySize={56}>
              {totalQ} questions, new every day. Take your time with each one.
            </Note>
            <div className="grid gap-3 content-start">
              {streakDays !== null && (
                <div className="hidden tab:block">
                  <StreakCounter days={streakDays} />
                </div>
              )}
              {/* Month theme */}
              {monthTheme && (
                <span className="justify-self-start rounded-full bg-soft px-3 py-1 border-outline border-line text-caption font-extrabold text-ink">
                  {monthTheme}
                </span>
              )}
            </div>
          </div>
        }
      />
      </div>
    </WidePage>
  );
}

/** A screen with one thing to say: Sparky, the words and the buttons, on a card in the middle. */
function CenteredMoment({
  mood,
  status = false,
  children,
}: {
  mood: 'happy' | 'thinking' | 'encouraging';
  /** Announce the words as a status (a wait). */
  status?: boolean;
  children: React.ReactNode;
}) {
  return (
    <WidePage className="min-h-screen flex items-center justify-center px-4 py-8 tab:px-0">
      <div
        className="ui-card ui-card-pop w-full max-w-[560px] p-6 tab:p-8 flex flex-col items-center gap-4 text-center"
        role={status ? 'status' : undefined}
      >
        <Sparky mood={mood} size={72} />
        {children}
      </div>
    </WidePage>
  );
}
