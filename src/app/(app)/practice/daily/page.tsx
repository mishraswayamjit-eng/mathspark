'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import QuestionCard from '@/components/QuestionCard';
import HintSystem from '@/components/HintSystem';
import StepByStep from '@/components/StepByStep';
import Sparky from '@/components/Sparky';
import Confetti from '@/components/Confetti';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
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

// ── Adapt JSON question → QuestionCard's Question type ───────────────────────

function adaptQuestion(
  cq: DailyChallenge['questions'][number],
  challengeId: string,
): Question {
  const opts = cq.options ?? [];
  return {
    id: cq.sourceId || `${challengeId}_Q${cq.questionNumber}`,
    topicId: cq.topicBucket ?? '',
    subTopic: cq.topicBucket ?? '',
    difficulty: 'Medium' as const,
    questionText: cq.questionText,
    questionLatex: '',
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
    misconceptionA: '',
    misconceptionB: '',
    misconceptionC: '',
    misconceptionD: '',
    source: 'daily_challenge',
  };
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
  if (outcome.score > 0) return 'You have earned all of today\'s XP already. Brilliant work!';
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
      <div className="min-h-screen bg-paper flex flex-col items-center justify-center px-6 gap-4 text-center">
        <Sparky mood="thinking" size={64} />
        <p className="text-label text-ink font-bold">{error}</p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
        <Button variant="secondary" href="/home">Back to Home</Button>
      </div>
    );
  }

  // ── Sending the answers ────────────────────────────────────────────────────
  if (phase === 'saving') {
    return (
      <div className="min-h-screen bg-paper flex flex-col items-center justify-center px-6 gap-4 text-center" role="status">
        <Sparky mood="thinking" size={64} />
        <p className="text-label font-bold text-ink-muted animate-pulse">Adding up your score...</p>
      </div>
    );
  }

  if (phase === 'saveFailed') {
    return (
      <div className="min-h-screen bg-paper flex flex-col items-center justify-center px-6 gap-4 text-center">
        <Sparky mood="encouraging" size={64} />
        <p className="text-label text-ink font-bold">
          We could not save your challenge just now. Your answers are safe here. Let&apos;s try again!
        </p>
        <Button onClick={() => void finish(picks)}>Try again</Button>
        <Button variant="secondary" href="/home">Back to Home</Button>
      </div>
    );
  }

  if (phase === 'stale') {
    return (
      <div className="min-h-screen bg-paper flex flex-col items-center justify-center px-6 gap-4 text-center">
        <Sparky mood="happy" size={64} />
        <p className="text-label text-ink font-bold">
          A new day has begun, and a fresh challenge is ready for you!
        </p>
        <Button onClick={() => window.location.reload()}>Play today&apos;s challenge</Button>
        <Button variant="secondary" href="/home">Back to Home</Button>
      </div>
    );
  }

  // ── Already completed today ────────────────────────────────────────────────
  if (phase === 'already') {
    return (
      <div className="min-h-screen flex flex-col items-center px-6 py-8 gap-6 max-w-lg mx-auto">
        <div className="text-center space-y-2">
          <div className="text-5xl" aria-hidden="true">✅</div>
          <h1 className="text-heading text-ink">
            Today&apos;s Daily Challenge is done!
          </h1>
          {prevResult && (
            <p className="text-label font-bold text-ink-muted">
              You scored <span className="font-extrabold text-success">{prevResult.score}/{prevResult.total}</span>
            </p>
          )}
        </div>

        {streakDays !== null && <StreakCounter days={streakDays} />}

        <Card className="flex items-start gap-3 w-full">
          <Sparky mood="happy" size={40} />
          <p className="text-label font-bold text-ink pt-1">
            Come back tomorrow for a fresh challenge! 🌟
          </p>
        </Card>

        {monthTheme && (
          <div className="bg-soft rounded-full px-4 py-1.5 border-2 border-line">
            <span className="text-caption font-extrabold text-ink">{monthTheme}</span>
          </div>
        )}

        <div className="flex flex-col gap-3 w-full mt-2">
          <Button href="/home" full>Back to Home</Button>
          <Button href="/practice" variant="secondary" full>Practise more</Button>
        </div>
      </div>
    );
  }

  // ── Done screen (just completed): everything here is what the server said ──
  if (phase === 'done' && outcome) {
    const { score, total } = outcome;
    const { text: sparkyText, mood } = scoreMessage(score, total);
    const earned = xpLine(outcome);

    return (
      <div className="min-h-screen flex flex-col items-center px-6 py-8 gap-5 max-w-lg mx-auto animate-stage-crossfade">
        {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}

        {/* Sparky celebrating */}
        <div className="animate-sparky-dance">
          <Sparky mood={mood} size={100} />
        </div>

        {/* Score */}
        <div className="text-center space-y-2">
          <div className={`text-6xl font-extrabold ${score >= 3 ? 'text-success' : 'text-ink'}`}>
            {score}/{total}
          </div>
          <p className="text-label font-bold text-ink-muted">
            {score === total ? 'Perfect score!' : `${score} correct`}
          </p>
          {earned && (
            <p className={outcome.xpAwarded > 0 ? 'text-title font-extrabold text-ink' : 'text-label font-bold text-ink-muted'}>
              {outcome.xpAwarded > 0 && <span aria-hidden="true">⭐ </span>}
              {earned}
            </p>
          )}
        </div>

        {/* Milestone */}
        {newMilestone && (
          <div className="bg-star rounded-card px-5 py-3 border-2 border-ink text-center animate-pop-in">
            <p className="text-title font-extrabold text-ink">{newMilestone}</p>
            <p className="text-caption font-extrabold text-ink mt-0.5">New milestone unlocked!</p>
          </div>
        )}

        {/* Streak */}
        <StreakCounter days={outcome.streak} />

        {/* Sparky message */}
        <Card className="flex items-start gap-3 w-full">
          <Sparky mood={mood} size={40} />
          <p className="text-label font-bold text-ink pt-1">{sparkyText}</p>
        </Card>

        {/* Fun fact */}
        {challenge?.funFact && (
          <div className="bg-soft rounded-card px-4 py-3 border-2 border-line w-full">
            <p className="text-caption font-extrabold text-ink-muted mb-1"><span aria-hidden="true">💡</span> Fun fact</p>
            <p className="text-label font-semibold text-ink">{challenge.funFact}</p>
          </div>
        )}

        {/* Result dots */}
        <ul className="flex gap-2 justify-center" aria-label="How each question went">
          {outcome.results.map((correct, i) => (
            <li
              key={i}
              aria-label={`Question ${i + 1}: ${correct ? 'got it' : 'not yet'}`}
              className={`w-8 h-8 rounded-full flex items-center justify-center border-2 font-extrabold text-body ${
                correct ? 'bg-success-soft border-success text-success' : 'bg-retry-soft border-retry text-retry'
              }`}
            >
              <span aria-hidden="true">{correct ? '✓' : '·'}</span>
            </li>
          ))}
        </ul>

        {/* Actions */}
        <div className="flex flex-col gap-3 w-full mt-2">
          <Button href="/home" full>Back to Home</Button>
        </div>
      </div>
    );
  }

  // ── Quiz in progress ──────────────────────────────────────────────────────
  if (!challenge) {
    return (
      <div className="min-h-screen bg-paper flex flex-col items-center justify-center px-6 gap-4 text-center">
        <Sparky mood="thinking" size={64} />
        <p className="text-label text-ink-muted font-bold">
          {grade !== null
            ? `There is no daily challenge for Grade ${grade} today.`
            : 'There is no daily challenge today.'}
        </p>
        <Button href="/home">Back to Home</Button>
      </div>
    );
  }

  const currentQuestion = challenge.questions[currentIdx];
  const adaptedQuestion = adaptQuestion(currentQuestion, challenge.challengeId);
  const totalQ = challenge.questions.length;
  const progressPct = ((currentIdx + (answered ? 1 : 0)) / totalQ) * 100;
  const isLast = currentIdx + 1 >= totalQ;

  return (
    <div className="min-h-screen flex flex-col px-4 py-6 max-w-lg mx-auto" style={{ paddingBottom: answered ? '50vh' : '80px' }}>
      {/* Mini confetti on correct */}
      {showMiniConfetti && <Confetti variant="mini" onDone={() => setShowMiniConfetti(false)} />}

      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xl" aria-hidden="true">🎯</span>
          <h1 className="text-title text-ink">Daily Challenge</h1>
        </div>
        {streakDays !== null && <StreakCounter days={streakDays} compact />}
      </div>

      {/* Month theme */}
      {monthTheme && (
        <div className="bg-soft rounded-full px-3 py-1 border-2 border-line self-start mb-4">
          <span className="text-caption font-extrabold text-ink">{monthTheme}</span>
        </div>
      )}

      {/* Progress bar */}
      <div className="w-full ui-meter h-3 mb-5">
        <div
          className="bg-action h-full rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Question counter */}
      <p className="text-caption font-bold text-ink-muted mb-3 text-center">
        Question {currentIdx + 1} of {totalQ}
      </p>

      {/* Question card */}
      <QuestionCard
        question={adaptedQuestion}
        answered={answered}
        selected={selected}
        onAnswer={handleAnswer}
      />

      {/* ── Sliding bottom panel (answer sheet) ── */}
      {answered && (
        <div
          className={`fixed bottom-0 left-[var(--shell-left,0px)] right-0 max-w-lg mx-auto z-[60] animate-slide-up overflow-y-auto rounded-t-card border-t-2 border-ink ${
            isCorrect ? 'bg-success-soft' : 'bg-retry-soft'
          }`}
          style={{ maxHeight: '50vh' }}
        >
          <div className="px-4 pt-4 pb-6 space-y-3">
            {isCorrect ? (
              <>
                <div className="flex items-center gap-3 border-l-4 border-success pl-3">
                  <div className="animate-sparky-dance flex-shrink-0">
                    <Sparky mood="celebrating" size={44} />
                  </div>
                  <div className="flex-1">
                    <p className="text-body font-extrabold text-ink">{PRAISE[currentIdx % PRAISE.length]}</p>
                  </div>
                </div>
                <Button variant="good" full onClick={handleNext}>
                  {isLast ? 'See results' : 'Next'}
                </Button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 border-l-4 border-retry pl-3">
                  <div className="flex-shrink-0">
                    <Sparky mood="encouraging" size={44} />
                  </div>
                  <p className="text-body font-extrabold text-retry">
                    Not quite! Let&apos;s think about this together.
                  </p>
                </div>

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

                <Button variant="retry" full onClick={handleNext}>
                  {isLast ? 'See results' : 'Got it'}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
