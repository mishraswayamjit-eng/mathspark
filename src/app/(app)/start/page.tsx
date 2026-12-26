'use client';

import { MS_PER_DAY } from '@/lib/timeConstants';
import { logError } from '@/lib/logger';
import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import QuestionCard from '@/components/QuestionCard';
import ProgressBar from '@/components/ProgressBar';
import Sparky from '@/components/Sparky';
import Confetti from '@/components/Confetti';
import DuoButton from '@/components/DuoButton';
import SparkyBubble from '@/components/SparkyBubble';
import type { Question, AnswerKey, DiagnosticAnswer } from '@/types';
import { useStudent } from '@/components/shell/StudentProvider';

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

const TOTAL = 5;
// Same shape the server checks; the parent email is how a child logs in again.
const SIGNUP_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
  'grade2':  'Grade 2 IPM',
  'grade3':  'Grade 3 IPM',
  'grade4':  'Grade 4 IPM',
  'grade5':  'Grade 5 IPM',
  'grade6':  'Grade 6 IPM',
  'grade7':  'Grade 7 IPM',
  'grade8':  'Grade 8 IPM',
  'grade9':  'Grade 9 IPM',
};

const GRADE_EMOJI: Record<number, string> = {
  2: '🌱', 3: '🌿', 4: '🌳', 5: '🍀', 6: '⭐', 7: '🌟', 8: '🏆', 9: '🎯',
};

const GRADE_QUESTION_COUNTS: Record<number, string> = {
  2: '420+', 3: '520+', 4: '1,200+', 5: '680+',
  6: '720+', 7: '780+', 8: '850+',   9: '900+',
};

// ── Step types ────────────────────────────────────────────────────────────────
// Flow: welcome → gradeSelect → goal → valueProp1 → dailyGoal → practiceTime
//       → valueProp2 → quiz (free, no auth) → results (free)
//       → signup (creates account, saves everything) → displayName

type Step =
  | 'welcome' | 'gradeSelect' | 'goal' | 'valueProp1'
  | 'dailyGoal' | 'practiceTime' | 'valueProp2'
  | 'quiz' | 'results' | 'signup' | 'displayName';

type Diff = 'Easy' | 'Medium' | 'Hard';

/** What POST /api/students answers with. */
interface CreatedStudent {
  id: string;
  name: string;
  grade: number;
  avatarColor?: string;
  trialExpiresAt?: string | null;
}

const STEP_PROGRESS: Record<Step, number> = {
  welcome: 0, gradeSelect: 10, goal: 20, valueProp1: 30,
  dailyGoal: 40, practiceTime: 50, valueProp2: 60,
  quiz: 70, results: 85, signup: 95, displayName: 100,
};

function nextDiff(d: Diff, up: boolean): Diff {
  if (up)  return d === 'Easy' ? 'Medium' : 'Hard';
  return d === 'Hard' ? 'Medium' : 'Easy';
}

function useCountUp(target: number, active: boolean): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    setValue(0);
    const step = Math.max(1, Math.ceil(target / 30));
    const id = setInterval(() => {
      setValue((v) => {
        const next = v + step;
        if (next >= target) { clearInterval(id); return target; }
        return next;
      });
    }, 40);
    return () => clearInterval(id);
  }, [target, active]);
  return value;
}

// ── Sparky witty responses ────────────────────────────────────────────────────

const GOAL_RESPONSES: Record<string, string> = {
  IPM:    'IPM warrior mode: activated! 💪',
  School: 'Ace every test — let\'s do this! 📝',
  Fun:    'Math is the best kind of fun! 🎲',
};

const DAILY_GOAL_RESPONSES: Record<number, string> = {
  10: 'That\'s ~50 questions a week! 🔥',
  15: 'That\'s ~75 questions a week! ⚡',
  20: 'That\'s ~100 questions a week — perfect! 🎯',
  30: 'That\'s ~150 questions a week — champion! 🏆',
};

const PRACTICE_TIME_RESPONSES: Record<string, string> = {
  Morning:   'Early bird catches the math worm! 🌅',
  Afternoon: 'The best time to sharpen your brain! ☀️',
  Evening:   'Wind down with some puzzles! 🌙',
};

// ── Onboarding progress bar ─────────────────────────────────────────────────

function OnboardingProgress({ step }: { step: Step }) {
  const pct = STEP_PROGRESS[step];
  return (
    <div className="fixed top-0 left-0 right-0 z-40 bg-transparent">
      <div className="max-w-lg mx-auto px-4 pt-3 pb-1">
      <div className="w-full ui-meter h-3.5">
        <div
          className="bg-action h-full rounded-full transition-[width] duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
      </div>
    </div>
  );
}

// ── Page wrapper ──────────────────────────────────────────────────────────────

function OnboardingShell({ children, step, variant = 'dark' }: {
  children: React.ReactNode;
  step: Step;
  variant?: 'dark' | 'white' | 'gradient';
}) {
  const bg = variant === 'gradient'
    ? 'bg-paper'
    : variant === 'white'
      ? 'bg-white'
      : 'bg-paper';

  return (
    <div className={`min-h-screen flex flex-col ${bg}`}>
      <OnboardingProgress step={step} />
      <div className="flex-1 flex flex-col items-center justify-center px-6 pt-10 pb-8">
        {children}
      </div>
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
  // send them Home. Checked once, on arrival, so a child who signs up on this
  // page is never moved on before the last step.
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
  const [studentId,     setStudentId]    = useState<string | null>(null);
  const [loading,       setLoading]      = useState(false);
  const [error,         setError]        = useState('');
  const [pendingRoute,  setPendingRoute] = useState<'/home' | '/test'>('/home');
  const [displayName,   setDisplayName]  = useState('');
  const [avatarColor,   setAvatarColor]  = useState('#3B82F6');
  const [dnError,       setDnError]      = useState('');
  const [trialDaysLeft, setTrialDaysLeft] = useState<number | null>(null);
  const [trialExpiry,   setTrialExpiry]  = useState<string | null>(null);
  const [pin,           setPin]          = useState('');
  // The account made by "Create Free Account", kept so a second tap (after a
  // sign-in hiccup) does not make another one.
  const [createdStudent, setCreatedStudent] = useState<CreatedStudent | null>(null);

  // ── Personalization state (saved to profile on sign-up) ───────────────────
  const [goal,          setGoal]         = useState<string>('');
  const [dailyGoal,     setDailyGoal]    = useState<number>(20);
  const [practiceTime,  setPracticeTime] = useState<string>('');
  const [sparkyMessage, setSparkyMessage] = useState<string>('');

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
  const countUp      = useCountUp(totalCorrect, step === 'results');
  const xpCountUp    = useCountUp(50, step === 'results');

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
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Start quiz (called from valueProp2) ────────────────────────────────────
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

  function computeResults() {
    return activePlan.map(({ topicId }) => {
      const topicAnswers = answers.filter((a) => a.topicId === topicId);
      const correct = topicAnswers.filter((a) => a.isCorrect).length;
      const total   = topicAnswers.length;
      const status: 'Strong' | 'Learning' | 'NotYet' =
        total > 0 && correct === total ? 'Strong'   :
        correct > 0                    ? 'Learning' : 'NotYet';
      return { topicId, name: TOPIC_NAMES[topicId] ?? topicId, correct, total, status };
    });
  }

  // ── Create account + save all quiz data retroactively ─────────────────────
  async function handleSignUp() {
    if (!name.trim() || !selectedGrade) return;
    if (!/^\d{4}$/.test(pin)) {
      setError('Please set a 4-digit PIN to protect your account.');
      return;
    }
    if (!SIGNUP_EMAIL_RE.test(parentEmail.trim())) {
      setError("Please ask a grown-up to type their email, so you can log in again later.");
      return;
    }
    setLoading(true);
    setError('');
    try {
      // 1. Create student with all collected preferences
      // (If an earlier tap made the account but could not sign in, reuse it
      // instead of making a second one.)
      let student = createdStudent;
      if (!student) {
        const res = await fetch('/api/students', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name:                  name.trim(),
            grade:                 selectedGrade,
            parentEmail:           parentEmail.trim() || undefined,
            examName:              goal || undefined,
            dailyGoalMins:         dailyGoal,
            preferredPracticeTime: practiceTime || undefined,
            pin,
          }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok || !body || typeof body.id !== 'string') {
          setError(
            res.status === 429
              ? 'Lots of new accounts were just made here. Please wait a few minutes and try again!'
              : res.status === 400 && body && typeof body.error === 'string' && body.error.indexOf('email') !== -1
                ? 'Please check the parent email address.'
                : "We couldn't finish that. Please try again!",
          );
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
      setStudentId(student.id);
      setDisplayName(name.trim().slice(0, 20));
      setAvatarColor(student.avatarColor ?? '#3B82F6');

      if (student.trialExpiresAt) {
        const days = Math.max(0, Math.ceil(
          (new Date(student.trialExpiresAt).getTime() - Date.now()) / MS_PER_DAY,
        ));
        setTrialDaysLeft(days);
        setTrialExpiry(new Date(student.trialExpiresAt).toLocaleDateString('en-IN', {
          day: 'numeric', month: 'long', year: 'numeric',
        }));
      }

      // 4. Retroactively save quiz attempts (now that we have auth)
      for (let i = 0; i < answers.length; i++) {
        const a = answers[i];
        fetch('/api/attempts', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            questionId: a.questionId,
            topicId:    a.topicId,
            selected:   selectedKeys[i] ?? 'A',
            isCorrect:  a.isCorrect,
            hintUsed:   0,
          }),
        }).catch((err) => logError('[fetch]', err));
      }

      // 5. Go to display name step
      setStep('displayName');
    } catch {
      setError("We couldn't finish that. Please try again!");
    } finally {
      setLoading(false);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 1: Welcome
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'welcome') {
    return (
      <OnboardingShell step="welcome" variant="gradient">
        <div className="flex flex-col items-center text-center gap-8">
          <div className="animate-sparky-dance">
            <Sparky mood="celebrating" size={120} />
          </div>
          <div className="space-y-3">
            <h1 className="text-display text-ink">
              Let&apos;s build your math superpowers!
            </h1>
            <p className="text-ink-muted text-lg leading-relaxed">
              Quick setup — takes about 2 minutes
            </p>
          </div>
          <div className="w-full max-w-sm space-y-3">
            <DuoButton variant="green" fullWidth onClick={() => setStep('gradeSelect')}>
              Let&apos;s Go!
            </DuoButton>
          </div>
        </div>
      </OnboardingShell>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 2: Grade Select
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'gradeSelect') {
    return (
      <OnboardingShell step="gradeSelect">
        <div className="bg-white rounded-card p-6 w-full max-w-sm border-2 border-ink shadow-hard-lg space-y-5 animate-fade-in">
          <div className="text-center space-y-1">
            <div className="text-5xl" aria-hidden="true">🎓</div>
            <h2 className="text-2xl font-extrabold text-gray-800">Which grade are you in?</h2>
            <p className="text-gray-500 text-sm font-medium">
              We&apos;ll personalise everything for you
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[2, 3, 4, 5, 6, 7, 8, 9].map((g) => (
              <button
                key={g}
                onClick={() => setSelectedGrade(g)}
                aria-pressed={selectedGrade === g}
                className={`flex flex-col items-center justify-center rounded-2xl py-3 px-2 border-2 transition-[colors,border-color,box-shadow,transform] active:scale-95 min-h-0 ${
                  selectedGrade === g
                    ? 'bg-action border-ink text-white shadow-hard-sm'
                    : 'bg-white border-line text-ink hover:border-ink'
                }`}
              >
                <span className="text-xl leading-none" aria-hidden="true">{GRADE_EMOJI[g]}</span>
                <span className="text-xs font-extrabold mt-1">Gr {g}</span>
                <span className="text-[10px] font-semibold opacity-60 mt-0.5">
                  {GRADE_QUESTION_COUNTS[g]}
                </span>
              </button>
            ))}
          </div>

          <DuoButton
            variant="green"
            fullWidth
            onClick={() => { if (selectedGrade) setStep('goal'); }}
            disabled={!selectedGrade}
          >
            Next
          </DuoButton>
        </div>
      </OnboardingShell>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 3: Goal
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'goal') {
    const goals = [
      { label: 'IPM Exam',     value: 'IPM',    emoji: '🎯' },
      { label: 'School Maths', value: 'School', emoji: '📚' },
      { label: 'Just for Fun', value: 'Fun',    emoji: '🎲' },
    ];

    return (
      <OnboardingShell step="goal">
        <div className="bg-white rounded-card p-6 w-full max-w-sm border-2 border-ink shadow-hard-lg space-y-5 animate-fade-in">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-extrabold text-gray-800">What are you preparing for?</h2>
          </div>

          {sparkyMessage && (
            <div className="flex justify-center">
              <SparkyBubble message={sparkyMessage} mood="encouraging" />
            </div>
          )}

          <div className="space-y-3">
            {goals.map((g) => (
              <button
                key={g.value}
                onClick={() => {
                  setGoal(g.value);
                  setSparkyMessage(GOAL_RESPONSES[g.value]);
                  setTimeout(() => { setSparkyMessage(''); setStep('valueProp1'); }, 1000);
                }}
                className={`flex items-center gap-3 w-full rounded-2xl px-5 py-4 border-2 transition-[colors,border-color,transform] active:scale-95 min-h-0 ${
                  goal === g.value
                    ? 'bg-soft border-ink text-ink shadow-hard-sm'
                    : 'bg-white border-line text-ink hover:border-ink'
                }`}
              >
                <span className="text-2xl" aria-hidden="true">{g.emoji}</span>
                <span className="font-bold text-base">{g.label}</span>
              </button>
            ))}
          </div>
        </div>
      </OnboardingShell>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 4: Value Prop 1
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'valueProp1') {
    return (
      <OnboardingShell step="valueProp1" variant="gradient">
        <div className="flex flex-col items-center text-center gap-8 animate-fade-in max-w-sm">
          <div className="animate-sparky-wave">
            <Sparky mood="encouraging" size={100} />
          </div>
          <div className="space-y-3">
            <h2 className="text-display text-ink">
              10,000+ questions from real exams
            </h2>
            <p className="text-ink-muted text-base leading-relaxed">
              Practice with actual IPM papers from 2016–2025, topic-wise drills, and smart revision
            </p>
          </div>
          <DuoButton variant="green" fullWidth onClick={() => setStep('dailyGoal')}>
            Continue
          </DuoButton>
        </div>
      </OnboardingShell>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 5: Daily Goal
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'dailyGoal') {
    const goals = [
      { mins: 10, label: '10 min', desc: 'Quick burst',    emoji: '⚡' },
      { mins: 15, label: '15 min', desc: 'Steady pace',    emoji: '🔥' },
      { mins: 20, label: '20 min', desc: 'Great habit',    emoji: '🎯', recommended: true },
      { mins: 30, label: '30 min', desc: 'Power session',  emoji: '🏆' },
    ];

    return (
      <OnboardingShell step="dailyGoal">
        <div className="bg-white rounded-card p-6 w-full max-w-sm border-2 border-ink shadow-hard-lg space-y-5 animate-fade-in">
          <div className="text-center space-y-1">
            <h2 className="text-xl font-extrabold text-gray-800">How much practice each day?</h2>
          </div>

          {sparkyMessage && (
            <div className="flex justify-center">
              <SparkyBubble message={sparkyMessage} mood="encouraging" />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {goals.map((g) => (
              <button
                key={g.mins}
                onClick={() => {
                  setDailyGoal(g.mins);
                  setSparkyMessage(DAILY_GOAL_RESPONSES[g.mins]);
                  setTimeout(() => { setSparkyMessage(''); setStep('practiceTime'); }, 1000);
                }}
                className={`relative flex flex-col items-center gap-1 rounded-2xl px-4 py-4 border-2 transition-[colors,border-color,transform] active:scale-95 min-h-0 ${
                  dailyGoal === g.mins && sparkyMessage
                    ? 'bg-soft border-ink text-ink shadow-hard-sm'
                    : 'bg-white border-line text-ink hover:border-ink'
                }`}
              >
                {g.recommended && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-star text-ink border-2 border-ink text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wide">
                    Best
                  </span>
                )}
                <span className="text-2xl" aria-hidden="true">{g.emoji}</span>
                <span className="font-extrabold text-base">{g.label}</span>
                <span className="text-xs font-medium text-gray-500">{g.desc}</span>
              </button>
            ))}
          </div>
        </div>
      </OnboardingShell>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 6: Practice Time
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'practiceTime') {
    const times = [
      { label: 'Morning',   desc: 'Before school', emoji: '🌅' },
      { label: 'Afternoon', desc: 'After school',  emoji: '☀️' },
      { label: 'Evening',   desc: 'Before bed',    emoji: '🌙' },
    ];

    return (
      <OnboardingShell step="practiceTime">
        <div className="bg-white rounded-card p-6 w-full max-w-sm border-2 border-ink shadow-hard-lg space-y-5 animate-fade-in">
          <div className="text-center space-y-1">
            <h2 className="text-xl font-extrabold text-gray-800">When do you like to practice?</h2>
          </div>

          {sparkyMessage && (
            <div className="flex justify-center">
              <SparkyBubble message={sparkyMessage} mood="happy" />
            </div>
          )}

          <div className="space-y-3">
            {times.map((t) => (
              <button
                key={t.label}
                onClick={() => {
                  setPracticeTime(t.label);
                  setSparkyMessage(PRACTICE_TIME_RESPONSES[t.label]);
                  setTimeout(() => { setSparkyMessage(''); setStep('valueProp2'); }, 1000);
                }}
                className={`flex items-center gap-3 w-full rounded-2xl px-5 py-4 border-2 transition-[colors,border-color,transform] active:scale-95 min-h-0 ${
                  practiceTime === t.label && sparkyMessage
                    ? 'bg-soft border-ink text-ink shadow-hard-sm'
                    : 'bg-white border-line text-ink hover:border-ink'
                }`}
              >
                <span className="text-2xl" aria-hidden="true">{t.emoji}</span>
                <div className="text-left">
                  <span className="font-bold text-base block">{t.label}</span>
                  <span className="text-xs text-gray-500 font-medium">{t.desc}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </OnboardingShell>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 7: Value Prop 2
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'valueProp2') {
    return (
      <OnboardingShell step="valueProp2" variant="gradient">
        <div className="flex flex-col items-center text-center gap-8 animate-fade-in max-w-sm">
          <div className="animate-sparky-bounce">
            <Sparky mood="thinking" size={100} />
          </div>
          <div className="space-y-3">
            <h2 className="text-display text-ink">
              Let&apos;s see where you stand
            </h2>
            <p className="text-ink-muted text-base leading-relaxed">
              5 quick questions to find your strengths — then we&apos;ll build your personalised path
            </p>
          </div>
          <DuoButton variant="green" fullWidth onClick={startQuiz}>
            Start Quiz
          </DuoButton>
        </div>
      </OnboardingShell>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 8: Quiz (5 questions, NO auth required)
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'quiz') {
    const qNum = answers.length + 1;
    const pct  = (answers.length / TOTAL) * 100;

    return (
      <div className="min-h-screen flex flex-col px-4 py-6 gap-4 bg-paper">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm text-gray-500 font-semibold">
            <span>Question {qNum} of {TOTAL}</span>
            <span>Quick check-in</span>
          </div>
          <ProgressBar value={pct} height="h-4" />
        </div>

        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4">
            <div className="animate-sparky-bounce">
              <Sparky mood="thinking" size={100} />
            </div>
            <p className="text-gray-500 font-semibold">Loading question…</p>
          </div>
        ) : question ? (
          <QuestionCard
            question={question}
            answered={answered}
            selected={selected}
            onAnswer={handleAnswer}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-4">
            <p className="text-gray-500 font-semibold">Loading question…</p>
          </div>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 10: Sign Up (REQUIRED to continue — wall after results)
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'signup') {
    return (
      <OnboardingShell step="signup">
        <div className="relative bg-white rounded-card p-6 w-full max-w-sm border-2 border-ink shadow-hard-lg space-y-5 animate-fade-in">
          <div className="absolute -top-8 right-4 animate-sparky-wave">
            <Sparky mood="encouraging" size={64} />
          </div>
          <div className="text-center pt-4 space-y-1">
            <h2 className="text-2xl font-extrabold text-gray-800">
              Save your results!
            </h2>
            <p className="text-gray-500 text-sm font-medium">
              Create a free account to keep your progress and start learning
            </p>
          </div>

          <div>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => { setName(e.target.value); setError(''); }}
              onKeyDown={(e) => e.key === 'Enter' && name.trim() && handleSignUp()}
              placeholder="Your first name"
              aria-label="Your first name"
              maxLength={30}
              className="w-full text-2xl font-bold text-center border-b-4 border-action bg-transparent outline-none py-2 text-gray-800 placeholder-gray-300"
            />
          </div>

          <div>
            <label className="text-xs font-extrabold text-gray-500 uppercase tracking-wide">
              Set a 4-digit PIN
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); setPin(v); setError(''); }}
              placeholder="••••"
              aria-label="4-digit PIN"
              className="w-full mt-1.5 text-2xl font-bold text-center tracking-[0.5em] border-b-4 border-line bg-transparent outline-none py-2 text-gray-800 placeholder-gray-300 focus:border-action transition-colors"
            />
            <p className="text-xs text-gray-500 font-medium mt-1">You'll need this to log in — keep it safe!</p>
          </div>

          <div>
            <label htmlFor="signup-parent-email" className="text-xs font-extrabold text-gray-500 uppercase tracking-wide">
              A parent&apos;s email
            </label>
            <input
              id="signup-parent-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={parentEmail}
              onChange={(e) => { setParentEmail(e.target.value); setError(''); }}
              placeholder="parent@email.com"
              maxLength={254}
              className="w-full mt-1.5 min-h-[48px] border-2 border-line rounded-control px-3 py-2.5 text-base font-medium text-gray-800 outline-none focus:border-action transition-colors"
            />
            <p className="text-xs text-gray-500 font-medium mt-1">
              Ask a grown-up to type this. You&apos;ll use this email and your PIN to log in again on another phone or after logging out.
            </p>
          </div>

          {error && <p className="text-retry text-sm text-center font-semibold">{error}</p>}

          <DuoButton variant="green" fullWidth onClick={handleSignUp} loading={loading} disabled={!name.trim() || pin.length !== 4 || !SIGNUP_EMAIL_RE.test(parentEmail.trim())}>
            Create Free Account
          </DuoButton>
        </div>
      </OnboardingShell>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 11: Display Name + Avatar
  // ═══════════════════════════════════════════════════════════════════════════

  if (step === 'displayName') {
    const AVATAR_COLORS = [
      '#FF9600','#58CC02','#1CB0F6','#FF4B4B',
      '#9B59B6','#00BCD4','#FFC800','#FF69B4',
      '#3B82F6','#58CC02','#F59E0B','#EF4444',
    ];
    const initial = displayName ? displayName[0].toUpperCase() : (name[0] ?? '?').toUpperCase();

    const handleJoinLeague = async () => {
      const trimmed = displayName.trim().slice(0, 20) || name.trim().slice(0, 20);
      if (!trimmed) return;
      if (studentId) {
        try {
          // The colour is saved on its own first, so it is kept even when the
          // name needs another go.
          await fetch('/api/student', {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ avatarColor }),
          });
          const res = await fetch('/api/student', {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ displayName: trimmed }),
          });
          if (res.status === 409) {
            setDnError('That name is already taken — try adding a number!');
            return;
          }
          if (res.status === 422) {
            setDnError("Let's pick a different name.");
            return;
          }
        } catch (err) {
          // Offline or a hiccup: carry on; the name can be set later in the profile.
          logError('[start] save leaderboard name', err);
        }
      }
      router.push(pendingRoute);
    };

    return (
      <OnboardingShell step="displayName">
        <div className="bg-white rounded-card p-6 w-full max-w-sm border-2 border-ink shadow-hard-lg space-y-5 animate-fade-in">
          <div className="text-center">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center text-3xl font-extrabold text-white mx-auto mb-3 border-2 border-ink shadow-hard-sm"
              style={{ backgroundColor: avatarColor }}
            >
              {initial}
            </div>
            <h2 className="text-2xl font-extrabold text-gray-800">Join the League!</h2>
            <p className="text-gray-500 text-sm font-medium mt-1">
              Pick a leaderboard name and colour
            </p>
          </div>

          <div>
            <label htmlFor="leaderboard-name" className="text-xs font-extrabold text-gray-500 uppercase tracking-wide">
              Your leaderboard name
            </label>
            <input
              id="leaderboard-name"
              type="text"
              autoFocus
              value={displayName}
              onChange={(e) => { setDisplayName(e.target.value); setDnError(''); }}
              onKeyDown={(e) => e.key === 'Enter' && handleJoinLeague()}
              placeholder={name.trim().slice(0, 20)}
              maxLength={20}
              className="w-full mt-1.5 text-xl font-bold text-center border-b-4 border-action bg-transparent outline-none py-2 text-gray-800 placeholder-gray-300"
            />
            {dnError && <p className="text-retry text-xs font-semibold text-center mt-1">{dnError}</p>}
          </div>

          <div>
            <label className="text-xs font-extrabold text-gray-500 uppercase tracking-wide">
              Avatar colour
            </label>
            <div className="flex flex-wrap gap-2 mt-2">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setAvatarColor(c)}
                  className={`w-11 h-11 rounded-full transition-transform active:scale-95 flex items-center justify-center min-h-0 ${
                    avatarColor === c ? 'ring-4 ring-offset-2 ring-gray-800 scale-110' : ''
                  }`}
                >
                  <span className="w-9 h-9 rounded-full block" style={{ backgroundColor: c }} />
                </button>
              ))}
            </div>
          </div>

          <DuoButton variant="green" fullWidth onClick={handleJoinLeague} loading={loading}>
            Let&apos;s go!
          </DuoButton>
          <button
            onClick={() => router.push(pendingRoute)}
            style={{ minHeight: 0 }}
            className="w-full text-center text-gray-500 text-sm font-semibold py-1 hover:text-gray-600 transition-colors"
          >
            Skip for now
          </button>
        </div>
      </OnboardingShell>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Step 9: Results (free — but CTAs lead to sign-up wall)
  // ═══════════════════════════════════════════════════════════════════════════

  const results  = computeResults();
  const strong   = results.filter((r) => r.status === 'Strong');
  const learning = results.filter((r) => r.status === 'Learning');
  const notYet   = results.filter((r) => r.status === 'NotYet');

  return (
    <div className="min-h-screen px-4 py-8 flex flex-col gap-6 bg-paper pb-12 animate-fade-in">
      {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}

      {/* Hero */}
      <div className="text-center space-y-4">
        <div className="flex justify-center animate-sparky-dance">
          <Sparky mood="celebrating" size={120} />
        </div>
        <h2 className="text-2xl font-extrabold text-gray-800">
          Great job! Here&apos;s how you did
        </h2>
        <div className="inline-flex items-baseline gap-2 bg-white border-2 border-ink shadow-hard-sm rounded-card px-6 py-3">
          <span className="text-4xl font-extrabold text-ink tabular-nums">{countUp}</span>
          <span className="text-gray-600 font-semibold text-base">out of {TOTAL} correct!</span>
        </div>
      </div>

      {/* XP teaser */}
      <div className="ui-hint text-center">
        <p className="font-extrabold text-hint-ink text-lg">
          <span aria-hidden="true">⭐ </span>+{xpCountUp} XP Welcome Bonus!
        </p>
        <p className="text-hint-ink text-xs font-bold mt-0.5">Sign up to claim your XP</p>
      </div>

      {/* Strong */}
      {strong.length > 0 && (
        <div>
          <h3 className="text-sm font-extrabold text-success uppercase tracking-wide mb-2">
            <span aria-hidden="true">✅ </span>You nailed it!
          </h3>
          <div className="space-y-2">
            {strong.map((r) => (
              <div key={r.topicId} className="bg-success-soft border-2 border-success rounded-control px-4 py-3 flex justify-between items-center">
                <span className="font-bold text-gray-800">{r.name}</span>
                <span className="text-success font-extrabold">{r.correct}/{r.total}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Learning */}
      {learning.length > 0 && (
        <div>
          <h3 className="text-sm font-extrabold text-hint-ink uppercase tracking-wide mb-2">
            <span aria-hidden="true">🟡 </span>Getting there!
          </h3>
          <div className="space-y-2">
            {learning.map((r) => (
              <div key={r.topicId} className="bg-hint border-2 border-hint-ink rounded-control px-4 py-3 flex justify-between items-center">
                <span className="font-bold text-gray-800">{r.name}</span>
                <span className="text-hint-ink font-extrabold">{r.correct}/{r.total}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Not Yet */}
      {notYet.length > 0 && (
        <div>
          <h3 className="text-sm font-extrabold text-gray-500 uppercase tracking-wide mb-2">
            <span aria-hidden="true">⬜ </span>Let&#39;s explore!
          </h3>
          <div className="space-y-2">
            {notYet.map((r) => (
              <div key={r.topicId} className="bg-white border-2 border-line rounded-control px-4 py-3 flex justify-between items-center">
                <span className="font-bold text-gray-800">{r.name}</span>
                <span className="text-gray-500 font-extrabold text-sm">
                  {r.total > 0 ? `${r.correct}/${r.total}` : 'Not tested yet'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sign-up CTA — the only way forward */}
      <div className="space-y-3">
        <DuoButton variant="green" fullWidth onClick={() => { setPendingRoute('/home'); setStep('signup'); }}>
          Save Results &amp; Start Learning
        </DuoButton>
        <DuoButton variant="blue" fullWidth onClick={() => { setPendingRoute('/test'); setStep('signup'); }}>
          Save Results &amp; Take a Mock Test
        </DuoButton>
      </div>
    </div>
  );
}
