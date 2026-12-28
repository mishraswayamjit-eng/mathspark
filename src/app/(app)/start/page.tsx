'use client';

import { logError } from '@/lib/logger';
import { useState, useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import QuestionCard from '@/components/QuestionCard';
import ProgressBar from '@/components/ProgressBar';
import Sparky from '@/components/Sparky';
import Confetti from '@/components/Confetti';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import type { Question, AnswerKey, DiagnosticAnswer } from '@/types';
import { useStudent } from '@/components/shell/StudentProvider';
import Field, { FormMessage, PinField } from '../auth/_parts/Field';
import { textLinkClass } from '../auth/_parts/AuthScreen';
import {
  AFTER_SIGNUP_ROUTE,
  GRADE_CHOICES,
  QUIZ_LENGTH,
  backStep,
  buildSignupBody,
  isOutsideSupportedGrades,
  resultGroups,
  resultsHeadline,
  signupFailureMessage,
  signupProblem,
  stepProgress,
  topicResults,
} from './flow';
import type { SignupField, Step, TopicStatus } from './flow';

// ── Diagnostic plan — grade-aware ─────────────────────────────────────────────

interface DiagnosticPlan {
  topicId: string;
  count: number;
}

function getDiagnosticPlan(grade: number): DiagnosticPlan[] {
  if (grade === 4) {
    return [
      { topicId: 'ch01-05', count: 1 },
      { topicId: 'ch09-10', count: 1 },
      { topicId: 'ch07-08', count: 1 },
      { topicId: 'ch11',    count: 1 },
      { topicId: 'ch06',    count: 1 },
    ];
  }
  return [{ topicId: `grade${grade}`, count: 5 }];
}

const TOTAL = QUIZ_LENGTH;

const TOPIC_NAMES: Record<string, string> = {
  'ch01-05': 'Number System',
  'ch06':    'Factors & Multiples',
  'ch07-08': 'Fractions',
  'ch09-10': 'Operations & BODMAS',
  'ch11':    'Decimal Fractions',
  'ch13':    'Algebraic Expressions',
  'ch18':    'Angles',
  'ch19':    'Triangles',
  'ch20':    'Quadrilaterals',
  'grade2':  'Grade 2 maths',
  'grade3':  'Grade 3 maths',
  'grade4':  'Grade 4 maths',
  'grade5':  'Grade 5 maths',
  'grade6':  'Grade 6 maths',
  'grade7':  'Grade 7 maths',
  'grade8':  'Grade 8 maths',
  'grade9':  'Grade 9 maths',
};

// Flow: welcome → grade → quiz (free, no auth) → results → sign-up → /home.
// The step order, defaults and messages live in ./flow.ts (unit-tested).

type Diff = 'Easy' | 'Medium' | 'Hard';

/** What POST /api/students answers with. */
interface CreatedStudent {
  id: string;
  name: string;
  grade: number;
}

function nextDiff(d: Diff, up: boolean): Diff {
  if (up)  return d === 'Easy' ? 'Medium' : 'Hard';
  return d === 'Hard' ? 'Medium' : 'Easy';
}

const HEADER_TITLE: Record<Step, string> = {
  welcome: 'MathSpark',
  grade:   'Your grade',
  quiz:    'Quick quiz',
  results: 'How you did',
  signup:  'Save my progress',
};

const RESULT_ROW: Record<TopicStatus, { box: string; mark: string }> = {
  Strong:   { box: 'bg-success-soft border-success', mark: '✅' },
  Learning: { box: 'bg-hint border-hint-ink',        mark: '🟡' },
  NotYet:   { box: 'bg-card border-line',            mark: '⬜' },
};

// ── Page frame: the shared header, one progress bar, then the step ───────────

function OnboardingFrame({ step, answered, subtitle, onBack, children }: {
  step: Step;
  answered: number;
  subtitle?: string;
  onBack?: () => void;
  children: React.ReactNode;
}) {
  const pct = stepProgress(step, answered);
  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <PageHeader title={HEADER_TITLE[step]} subtitle={subtitle} onBack={onBack} />
      {step !== 'welcome' && (
        <div
          className="px-4 pt-3"
          role="progressbar"
          aria-label="How far along you are"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <ProgressBar value={pct} height="h-3.5" />
        </div>
      )}
      <div className="flex-1 flex flex-col px-4 py-5 gap-4 animate-fade-in">{children}</div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Page component
// ══════════════════════════════════════════════════════════════════════════════

export default function StartPage() {
  const router = useRouter();

  // A child who is already signed in (valid session cookie) must not make a
  // second account here, which happened when iOS had cleared localStorage:
  // send them Home. Checked once, on arrival.
  const { student: signedInStudent } = useStudent();
  useEffect(() => {
    if (signedInStudent) { router.replace('/home'); return; }
    // The shell could not load the child on the server (or nobody is signed
    // in): ask the session once. Offline or signed out: stay here.
    let cancelled = false;
    fetch('/api/home?shell=1', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { student?: { id?: string } } | null) => {
        if (cancelled || !body || !body.student || !body.student.id) return;
        router.replace('/home');
      })
      .catch(() => { /* offline: onboarding still works */ });
    return () => { cancelled = true; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  // ── Navigation state ──────────────────────────────────────────────────────
  const [step,          setStep]         = useState<Step>('welcome');
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);
  const [name,          setName]         = useState('');
  const [parentEmail,   setParentEmail]  = useState('');
  const [pin,           setPin]          = useState('');
  const [loading,       setLoading]      = useState(false);
  const [error,         setError]        = useState('');
  const [errorField,    setErrorField]   = useState<SignupField | null>(null);
  // The account made by "Create my account", kept so a second tap (after a
  // sign-in hiccup) does not make another one.
  const [createdStudent, setCreatedStudent] = useState<CreatedStudent | null>(null);

  // ── Diagnostic plan ───────────────────────────────────────────────────────
  const [activePlan, setActivePlan] = useState<DiagnosticPlan[]>([]);

  // ── Quiz state (runs WITHOUT auth — answers stored locally) ───────────────
  const [question,     setQuestion]     = useState<Question | null>(null);
  const [answered,     setAnswered]     = useState(false);
  const [selected,     setSelected]     = useState<AnswerKey | null>(null);
  const [planIdx,      setPlanIdx]      = useState(0);
  const [countInTopic, setCountInTopic] = useState(0);
  const [difficulty,   setDifficulty]   = useState<Diff>('Medium');
  const [seenIds,      setSeenIds]      = useState<string[]>([]);
  const [answers,      setAnswers]      = useState<DiagnosticAnswer[]>([]);
  const [showConfetti, setShowConfetti] = useState(false);

  // Store selected keys for retroactive attempt saving
  const [selectedKeys, setSelectedKeys] = useState<AnswerKey[]>([]);

  const totalCorrect = answers.filter((a) => a.isCorrect).length;

  // The server's signed list of the questions it has served this visitor; the
  // grader only checks a question on that list.
  const diagnosticTokenRef = useRef<string>('');

  // ── Fetch one diagnostic question (public, no auth) ───────────────────────
  const fetchQuestion = useCallback(async (topicId: string, diff: Diff, seen: string[]) => {
    setLoading(true);
    setAnswered(false);
    setSelected(null);
    try {
      const params = new URLSearchParams({
        topicId,
        difficulty: diff,
        exclude: seen.join(','),
      });
      if (diagnosticTokenRef.current) params.set('token', diagnosticTokenRef.current);
      const res = await fetch(`/api/diagnostic?${params}`, { cache: 'no-store' });
      if (!res.ok) { setQuestion(null); return; }
      const data: Question & { diagnosticToken?: string } = await res.json();
      if (typeof data.diagnosticToken === 'string') diagnosticTokenRef.current = data.diagnosticToken;
      const { diagnosticToken: _token, ...served } = data;
      setQuestion(served);
    } catch (err) {
      // No connection: the quiz step offers "Try again".
      logError('[start] fetch quiz question', err);
      setQuestion(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Start quiz (called from the grade step) ───────────────────────────────
  async function startQuiz() {
    if (!selectedGrade) return;
    const plan = getDiagnosticPlan(selectedGrade);
    setActivePlan(plan);
    setStep('quiz');
    diagnosticTokenRef.current = '';
    await fetchQuestion(plan[0].topicId, 'Medium', []);
  }

  // ── Handle answer (server-side grading via /api/diagnostic/check) ─────────
  async function handleAnswer(key: AnswerKey) {
    if (!question || answered) return;
    setSelected(key);    // Show which option was tapped

    // Grade server-side — correctAnswer is not sent to the client
    let isCorrect = false;
    try {
      const res = await fetch('/api/diagnostic/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questionId: question.id, selected: key, token: diagnosticTokenRef.current }),
      });
      if (res.ok) {
        const data = await res.json();
        isCorrect = data.isCorrect;
        // Set correctAnswer on question so QuestionCard can show visual feedback
        setQuestion((prev) => prev ? { ...prev, correctAnswer: data.correctAnswer } : null);
      }
    } catch {
      // No connection: count it as not yet known
    }

    setAnswered(true);

    const newAnswers: DiagnosticAnswer[] = [
      ...answers,
      { topicId: activePlan[planIdx].topicId, questionId: question.id, isCorrect },
    ];
    setAnswers(newAnswers);
    setSelectedKeys((prev) => [...prev, key]);

    setTimeout(() => advance(isCorrect, newAnswers), 1200);
  }

  // ── Advance to next question or results ───────────────────────────────────
  async function advance(wasCorrect: boolean, currentAnswers: DiagnosticAnswer[]) {
    const newDiff  = nextDiff(difficulty, wasCorrect);
    const newCount = countInTopic + 1;
    const newSeen  = [...seenIds, question!.id];

    if (currentAnswers.length >= TOTAL || planIdx >= activePlan.length) {
      setShowConfetti(true);
      setStep('results');
      return;
    }

    let nextPlanIdx = planIdx;
    let nextCount   = newCount;

    if (newCount >= activePlan[planIdx].count) {
      nextPlanIdx = planIdx + 1;
      nextCount   = 0;
      if (nextPlanIdx >= activePlan.length) {
        setShowConfetti(true);
        setStep('results');
        return;
      }
    }

    setPlanIdx(nextPlanIdx);
    setCountInTopic(nextCount);
    setDifficulty(newDiff);
    setSeenIds(newSeen);
    await fetchQuestion(activePlan[nextPlanIdx].topicId, newDiff, newSeen);
  }

  // ── Create account + save all quiz data retroactively ─────────────────────
  async function handleSignUp() {
    if (!selectedGrade || loading) return;
    const form = { name, parentEmail, pin };
    const problem = signupProblem(form);
    if (problem) {
      setError(problem.message);
      setErrorField(problem.field);
      return;
    }
    setLoading(true);
    setError('');
    setErrorField(null);
    try {
      // 1. Create the student. (If an earlier tap made the account but could
      // not sign in, reuse it instead of making a second one.)
      let student = createdStudent;
      if (!student) {
        const res = await fetch('/api/students', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(buildSignupBody(form, selectedGrade)),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok || !body || typeof body.id !== 'string') {
          setError(signupFailureMessage(res.status));
          return;
        }
        student = body as CreatedStudent;
        setCreatedStudent(student);
      }

      // 2. Set auth cookie (PIN is mandatory, so the session call must send it)
      const sessionRes = await fetch('/api/student/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ studentId: student.id, pin }),
      });
      if (!sessionRes.ok) {
        setError("Your account is ready, but we couldn't sign you in yet. Tap the button to try again!");
        return;
      }

      // 3. localStorage for UI
      localStorage.setItem('mathspark_student_id',    student.id);
      localStorage.setItem('mathspark_student_name',  student.name);
      localStorage.setItem('mathspark_student_grade', String(selectedGrade));

      // 4. Retroactively save quiz attempts (now that we have auth).
      // `keepalive` lets them finish while the app moves on to Home.
      for (let i = 0; i < answers.length; i++) {
        const a = answers[i];
        fetch('/api/attempts', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            questionId: a.questionId,
            topicId:    a.topicId,
            selected:   selectedKeys[i] ?? 'A',
            isCorrect:  a.isCorrect,
            hintUsed:   0,
          }),
        }).catch((err) => logError('[fetch]', err));
      }

      // 5. Straight into the app. The leaderboard name falls back to the first
      // name until the child picks one in their profile.
      router.push(AFTER_SIGNUP_ROUTE);
    } catch (err) {
      logError('[start] sign up', err);
      setError("We couldn't save that just now. Please try again!");
    } finally {
      setLoading(false);
    }
  }

  function goBack() {
    const to = backStep(step);
    if (!to) return;
    // Sign-up reached by skipping the quiz has no results to go back to.
    setStep(to === 'results' && answers.length === 0 ? 'grade' : to);
    setError('');
    setErrorField(null);
  }
  const onBack = backStep(step) ? goBack : undefined;

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 1: Welcome
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'welcome') {
    return (
      <OnboardingFrame step="welcome" answered={0}>
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-6">
          <div className="animate-sparky-dance">
            <Sparky mood="celebrating" size={120} />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-display text-ink">Hi! I&apos;m Sparky.</h2>
            <p className="text-body text-ink">Let&apos;s find out what you already know! <span aria-hidden="true">🌟</span></p>
            <p className="text-label text-ink-muted">
              Maths practice for Grades 4 and 5. Five quick questions, about 2 minutes.
            </p>
          </div>
          <div className="w-full space-y-3">
            <Button full onClick={() => setStep('grade')}>Let&apos;s go!</Button>
            <Button variant="secondary" full href="/student/login">I already have an account</Button>
          </div>
        </div>
      </OnboardingFrame>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 2: Grade
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'grade') {
    return (
      <OnboardingFrame step="grade" answered={0} onBack={onBack}>
        <Card pop pad="lg" className="space-y-5">
          <div className="text-center space-y-1">
            <h2 className="font-display text-heading text-ink">Which grade are you in?</h2>
            <p className="text-label text-ink-muted">We&apos;ll pick questions that fit you</p>
          </div>

          <div className="grid grid-cols-4 gap-2" role="group" aria-label="Your grade">
            {GRADE_CHOICES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGrade(g)}
                aria-pressed={selectedGrade === g}
                aria-label={`Grade ${g}`}
                className={`flex flex-col items-center justify-center min-h-[64px] rounded-control border-2 transition-[background-color,border-color,box-shadow,transform] active:scale-95 ${
                  selectedGrade === g
                    ? 'bg-action border-ink text-white shadow-hard-sm'
                    : 'bg-card border-line text-ink hover:border-ink'
                }`}
              >
                <span className="text-caption font-bold" aria-hidden="true">Grade</span>
                <span className="font-display text-heading leading-none" aria-hidden="true">{g}</span>
              </button>
            ))}
          </div>

          {isOutsideSupportedGrades(selectedGrade) ? (
            <p className="ui-hint text-label">
              MathSpark is built for Grades 4 and 5 right now. You&apos;re still welcome to try it!
            </p>
          ) : (
            <p className="text-caption text-ink-muted text-center">MathSpark is built for Grades 4 and 5 right now.</p>
          )}

          <Button full onClick={startQuiz} disabled={!selectedGrade}>Start the quiz</Button>
        </Card>
      </OnboardingFrame>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 3: Quiz (5 questions, NO auth required, no timer)
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'quiz') {
    const qNum = Math.min(TOTAL, answers.length + (answered ? 0 : 1));

    return (
      <OnboardingFrame step="quiz" answered={answers.length} subtitle={`Question ${qNum} of ${TOTAL}`}>
        <p className="text-label font-bold text-ink-muted text-center">
          Let&apos;s find out what you already know! <span aria-hidden="true">🌟</span>
        </p>

        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4" role="status" aria-live="polite">
            <div className="animate-sparky-bounce">
              <Sparky mood="thinking" size={100} />
            </div>
            <p className="text-label font-bold text-ink-muted">Getting your question ready…</p>
          </div>
        ) : question ? (
          <QuestionCard
            question={question}
            answered={answered}
            selected={selected}
            onAnswer={handleAnswer}
          />
        ) : (
          <EmptyState
            mood="thinking"
            title="Sparky couldn't fetch that question"
            line="Check the internet and try again. Your answers so far are safe."
            action={{
              label: 'Try again',
              onClick: () => {
                const topic = activePlan[planIdx];
                if (topic) fetchQuestion(topic.topicId, difficulty, seenIds);
              },
            }}
          >
            <button type="button" onClick={() => setStep(answers.length > 0 ? 'results' : 'signup')} className={textLinkClass}>
              Skip the quiz
            </button>
          </EmptyState>
        )}
      </OnboardingFrame>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 5: Sign up (first name, a parent's email, a 4-digit PIN)
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'signup') {
    return (
      <OnboardingFrame step="signup" answered={answers.length} onBack={onBack}>
        <Card pop pad="lg">
          <div className="text-center space-y-1 mb-5">
            <div className="flex justify-center">
              <Sparky mood="encouraging" size={64} />
            </div>
            <h2 className="font-display text-heading text-ink">Save my progress</h2>
            <p className="text-label text-ink-muted">Three quick things, then we start. It&apos;s free.</p>
          </div>

          <form
            className="space-y-4"
            noValidate
            onSubmit={(e) => { e.preventDefault(); handleSignUp(); }}
          >
            <Field
              id="signup-name" label="Your first name" autoFocus autoComplete="given-name" maxLength={30}
              value={name} invalid={errorField === 'name'}
              onChange={(v) => { setName(v); setError(''); setErrorField(null); }}
            />
            <Field
              id="signup-parent-email" type="email" label="A parent's email" inputMode="email" autoComplete="email"
              maxLength={254} placeholder="parent@email.com"
              value={parentEmail} invalid={errorField === 'parentEmail'}
              onChange={(v) => { setParentEmail(v); setError(''); setErrorField(null); }}
              help="Ask a grown-up to type this. You'll use it with your PIN to log in again."
            />
            <PinField
              id="signup-pin" label="Choose a PIN with 4 numbers" autoComplete="off"
              value={pin} invalid={errorField === 'pin'}
              onChange={(v) => { setPin(v); setError(''); setErrorField(null); }}
              help="You'll need this to log in, so keep it safe!"
            />

            <FormMessage>{error}</FormMessage>

            <Button type="submit" full loading={loading}>Create my account</Button>
          </form>
        </Card>
        <p className="text-center text-label text-ink-muted">
          Already have an account?{' '}
          <Link href="/student/login" className={textLinkClass}>Sign in</Link>
        </p>
      </OnboardingFrame>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 4: Results (strengths first; the one way forward is "Save my progress")
  // ═══════════════════════════════════════════════════════════════════════════

  const groups = resultGroups(topicResults(activePlan, answers, TOPIC_NAMES));

  return (
    <OnboardingFrame step="results" answered={answers.length}>
      {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}

      <div className="text-center space-y-3">
        <div className="flex justify-center animate-sparky-dance">
          <Sparky mood="celebrating" size={104} />
        </div>
        <h2 className="font-display text-heading text-ink">{resultsHeadline(totalCorrect)}</h2>
        <Card pop className="inline-flex items-baseline gap-2">
          <span className="font-display text-display text-ink tabular-nums">{totalCorrect}</span>
          <span className="text-body font-bold text-ink-muted">out of {TOTAL} right</span>
        </Card>
      </div>

      {groups.map((group) => (
        <section key={group.status} aria-label={group.title} className="space-y-2">
          <h3 className="font-display text-title text-ink">
            <span aria-hidden="true">{RESULT_ROW[group.status].mark} </span>{group.title}
          </h3>
          {group.rows.map((r) => (
            <div
              key={r.topicId}
              className={`${RESULT_ROW[group.status].box} border-2 rounded-control px-4 py-3 flex justify-between items-center gap-3`}
            >
              <span className="text-body font-bold text-ink">{r.name}</span>
              <span className="text-label font-extrabold text-ink tabular-nums shrink-0">
                {r.total > 0 ? `${r.correct} of ${r.total}` : 'Not tried yet'}
              </span>
            </div>
          ))}
        </section>
      ))}

      <div className="mt-auto pt-2 space-y-2">
        <Button full onClick={() => setStep('signup')}>Save my progress</Button>
        <p className="text-caption text-ink-muted text-center">Free. Takes one minute with a grown-up.</p>
      </div>
    </OnboardingFrame>
  );
}
