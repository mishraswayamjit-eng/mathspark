'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { track } from '@vercel/analytics';
import QuestionCard from '@/components/QuestionCard';
import HintSystem from '@/components/HintSystem';
import StepByStep from '@/components/StepByStep';
import AnimatedWalkthrough from '@/components/AnimatedWalkthrough';
import Sparky from '@/components/Sparky';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import Icon from '@/components/ui/Icon';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import { WidePage } from '@/components/ui/PageColumn';
import { useSounds } from '@/hooks/useSounds';
import { useConceptSuggestions } from '@/hooks/useConceptSuggestions';
import type { Question, AnswerKey } from '@/types';
import { saveSessionData } from '@/lib/nudges';
import { formatMinutes, isUnlimitedPlan } from '@/lib/usageLimits';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import {
  LESSON_SIZE,
  SPEED_DRILL_MS, MAX_BONUS_PER_LESSON, MAX_BONUS_PER_ORIGIN,
  TOPIC_EMOJI,
  type Phase, type TrialStatus, type BonusMode, type QuestionResult,
} from '@/components/practice';
import { LessonProgressBar } from '@/components/practice';
import { ReviewIntroScreen, NoQuestionsScreen, LoadTroubleScreen, LevelRunOutScreen, LessonIntro } from '@/components/practice';
import { ResultActions, HintNote, LESSON_LABEL } from '@/components/practice';
import { SparkySays, SidePane, WorkPaneDock, PRACTICE_STAGE_CLS } from '@/components/practice/SessionChrome';
import type { QuestInfo } from '@/components/practice/dressSlots';
import { useDress } from '@/lib/look/dress';
import { retryAfterFirstAnswer, resultView, type RetryState } from '@/components/practice/helpLadder';
import { logError } from '@/lib/logger';
import { optionNote } from '@/lib/kindNote';
import { shownSteps } from '@/lib/drillHelp';
import NoSolutionNote from '@/components/practice/NoSolutionNote';
import AskSparkyButton from '@/components/shell/AskSparkyButton';
import { publishScreenContext, clearScreenContext, requestOpenSparky } from '@/lib/sparkyContext';
import FigureView from '@/components/figures/FigureView';
import WorkPane from '@/components/figures/WorkPane';
import StepPlayer, { hasSolutionSteps } from '@/components/figures/StepPlayer';
import TeachPlayer from '@/components/teach/TeachPlayer';
import LessonSheet from '@/components/teach/LessonSheet';
import { useTeachAvailable } from '@/components/teach/player/useTeachAvailable';
import { useTutorVoice } from '@/hooks/useTutorVoice';
import type { TutorEvent } from '@/lib/tutor/reactions';
import TopicLadder from '@/components/practice/TopicLadder';
import VoiceSettingsButton from '@/components/voice/VoiceSettingsButton';
import type { LadderInfo } from '@/lib/practice/ladderTypes';
import { ladderAfterAnswer } from '@/lib/practice/ladder';
import { TOPIC_TREE } from '@/data/topicTree';
import { chapterForPractice } from '@/lib/chapters/offer';
import { LEVEL_LABEL, levelForPractice, levelOffers, practiceHrefWithLevel, type LevelCounts, type LevelOffer, type PracticeLevel } from '@/lib/practice/level';
import { rememberLevelChoice } from '@/components/topics/LevelPicker';
import { fetchWithRetry, isAbortError } from '@/lib/practice/fetchWithRetry';
import { createSaveGate, nextWaitsForSave } from '@/lib/practice/saveGate';

/** How long an open question can sit untouched before the tutor says something, once. */
const IDLE_SECONDS = 40;

/**
 * How long the loading screen shows before a calm "still getting it" line is
 * added. The question fetch itself is tried up to three times (about twenty
 * seconds in all, see src/lib/practice/fetchWithRetry.ts) before the
 * "try again" screen.
 */
const SLOW_LOAD_MS = 4000;

/** A single try with a time limit: for side requests whose failure is already handled kindly. */
const ONE_TRY = { timeoutsMs: [8000] } as const;

/** Where answers given offline wait until they can be sent. */
const ATTEMPT_QUEUE_KEY = 'mathspark_attempt_queue';

/**
 * The next question could not be fetched (no connection, a timeout, a server
 * hiccup, signed out). Not the same as "no questions left", which is `null`.
 */
function questionFetchFailure(why: string): Error {
  return new Error(`question fetch did not succeed: ${why}`);
}

/**
 * True when a "no more questions" reply (404) says the picked level has run out
 * (`levelRunOut`). An unreadable body counts as no.
 */
async function levelRanOut(res: Response): Promise<boolean> {
  try {
    const body = (await res.json()) as { levelRunOut?: unknown };
    return body.levelRunOut === true;
  } catch {
    return false;
  }
}

/** True when both ladders show the same place (step and count). */
function sameLadderPlace(a: LadderInfo, b: LadderInfo): boolean {
  return a.current === b.current && a.got === b.got && a.needed === b.needed && a.complete === b.complete;
}

/**
 * A question as `/api/questions/next` sends it: when the child is practising
 * one topic, it also carries where they are on that topic's ladder.
 */
// `chapterAllSeen`: "Pick a chapter" only, set when every question in the chapter has
// been seen lately and this one is served again (src/app/api/questions/next/route.ts).
type PracticeQuestion = Question & { ladder?: LadderInfo; chapterAllSeen?: boolean };

/** True when ladder `a` shows less progress than ladder `b`. */
function ladderBehind(a: LadderInfo, b: LadderInfo): boolean {
  if (a.complete) return false;
  if (b.complete) return true;
  return a.current < b.current || (a.current === b.current && a.got < b.got);
}

/** The ladder carried by a fetched question, when it has one in the expected shape. */
function ladderOf(q: PracticeQuestion | null): LadderInfo | null {
  return q && q.ladder && Array.isArray(q.ladder.steps) ? q.ladder : null;
}

/** The words of one option (A to D) of a question. */
function optionText(q: Question, key: AnswerKey): string {
  const idx = 'ABCD'.indexOf(key);
  const text = idx >= 0 ? q[`option${idx + 1}` as keyof Question] : '';
  return typeof text === 'string' ? text : '';
}

// ── Main component ────────────────────────────────────────────────────────────

export default function PracticePage() {
  const params        = useParams();
  const router        = useRouter();
  const searchParams  = useSearchParams();
  const topicId       = params.topicId as string;
  const isSpeedMode   = searchParams.get('mode') === 'speed';
  const isSampleMode  = MONETIZATION_ENABLED && searchParams.get('sample') === 'true';
  const subTopicParam = searchParams.get('subTopic') ?? '';
  const conceptId     = searchParams.get('from') === 'concept' ? searchParams.get('conceptId') : null;
  const SAMPLE_LIMIT  = 5;
  const { playCorrect, playWrong, playStreak, muted, toggleMute } = useSounds();
  // The parts that draw this screen's slots (src/lib/look/dress.ts): Notebook's, or
  // Adventure's quest parts. Same props either way; every piece of state stays here.
  const D = useDress();

  // The one topic being practised, when the link named one: the topic-tree node
  // the `subTopic` parameter points at. Every screen of the session names this
  // topic (not the whole grade), and "one more lesson" comes back to it.
  const wantedKey = subTopicParam.trim().toLowerCase();
  const focusNode = wantedKey
    ? TOPIC_TREE.filter((n) => n.dbTopicId === topicId && (n.subTopicKey ?? '').toLowerCase() === wantedKey)[0]
    : undefined;
  // One topic of a keyed grade is served by the topic ladder, which sets the
  // difficulty itself: the "could you solve these?" question has no say there.
  const onLadderPath = focusNode !== undefined && /^grade\d+$/.test(topicId);
  // "Pick a chapter": the chapter this session keeps to, from the link (`chapter=<id>`).
  // Only a chapter of this very topic, in a grade that offers chapters, counts; anything
  // else is ignored and the whole topic is practised, as before. It lives in the address
  // only, so "Practise again" and a reload keep it. The server checks it again.
  const chapterParam = searchParams.get('chapter') ?? '';
  const chapter = chapterParam ? chapterForPractice(topicId, subTopicParam, chapterParam) : null;
  const chapterId = chapter ? chapter.id : '';
  const chapterName = chapter ? chapter.name : '';
  const chapterEncoded = chapterId ? `&chapter=${encodeURIComponent(chapterId)}` : '';
  // "Pick a level": the one difficulty this session keeps to (`level=easy|medium|hard`),
  // or null for Mixed. Anything else in the link is ignored. It lives in the address only
  // (never stored on the server), and the server checks it again. While a level is
  // picked the topic ladder, the "could you solve these?" question and the streak rules
  // do not move the difficulty; grading, XP and mastery are exactly as without it.
  const level = levelForPractice(searchParams.get('level'));
  const levelEncoded = level ? `&level=${level}` : '';
  // Level changes are offered at the end of a lesson on one topic, not in a speed drill,
  // a sample or whole-grade practice.
  const levelOffered = !isSpeedMode && !isSampleMode && (focusNode !== undefined || !/^grade\d+$/.test(topicId));
  const confidenceKey = `mathspark_confidence_${topicId}${wantedKey ? `_${wantedKey}` : ''}`;

  // ── Core state ─────────────────────────────────────────────────────────────
  const [studentId,   setStudentId]   = useState<string | null>(null);
  const [topicName,   setTopicName]   = useState('');
  const [studentName, setStudentName] = useState('');
  const [questions,   setQuestions]   = useState<Question[]>([]);
  const [phase,       setPhase]       = useState<Phase>('loading');
  // Where the child is on this topic's ladder: the latest one the server sent
  // with a question. Null when practice is not on a single topic.
  const [ladder,      setLadder]      = useState<LadderInfo | null>(null);
  // The ladder as moved on by the answer just given, until the server's next
  // one arrives. The next question waits for that answer to be saved (see
  // saveGate below), but only up to a cap: past it the ladder that comes with
  // the question can be one answer behind.
  const answeredLadderRef = useRef<LadderInfo | null>(null);
  // The ladder as it stood just BEFORE that answer. A server ladder that is
  // exactly this one has not caught up with the answer yet; any other one is
  // the server's word (a step back included) and is shown.
  const preAnswerLadderRef = useRef<LadderInfo | null>(null);

  // Current question tracking
  const [qIndex,      setQIndex]      = useState(0);
  const [selected,    setSelected]    = useState<AnswerKey | null>(null);
  const [lastCorrect, setLastCorrect] = useState(false);
  const [hintLevel,   setHintLevel]   = useState(0);
  const [hintUsed,    setHintUsed]    = useState(false); // for this question

  // The second go after a first miss (see components/practice/helpLadder.ts).
  // It is for learning only: never sent to the server, no XP, no mastery.
  const [retry,     setRetry]     = useState<RetryState>('none');
  const [retryPick, setRetryPick] = useState<AnswerKey | null>(null);
  const retryNudgeRef = useRef<HTMLDivElement | null>(null);

  // XP / Streak
  const [xp,       setXp]       = useState(0);
  // The day's XP cap held some of this lesson's XP back (the server says so with
  // each answer). Display only: the end screen says why instead of a bare "+0".
  const [xpCapped, setXpCapped] = useState(false);
  // "Pick a chapter": the server served a question again because every question in
  // the chapter has been seen. The end screen says so once, kindly.
  const [chapterAllSeen, setChapterAllSeen] = useState(false);
  // "Pick a level": the picked level has no new questions left (the server said so).
  const [levelRunOut, setLevelRunOut] = useState(false);
  // How many questions each level can serve in this pool (topic or chapter), so the level
  // select and the level offers never point at an empty level. Null: not known, all offered.
  const [levelCounts, setLevelCounts] = useState<LevelCounts | null>(null);
  useEffect(() => {
    if (!levelOffered) return;
    let live = true;
    const sub = subTopicParam ? `&subTopic=${encodeURIComponent(subTopicParam)}` : '';
    fetch(`/api/practice/level-counts?topicId=${encodeURIComponent(topicId)}${sub}${chapterEncoded}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { counts?: LevelCounts | null } | null) => {
        if (live && data && data.counts) setLevelCounts(data.counts);
      })
      // Not known: every level stays offered, as before.
      .catch((err) => logError('[practice] level counts', err));
    return () => {
      live = false;
    };
  }, [levelOffered, topicId, subTopicParam, chapterEncoded]);
  const [streak,   setStreak]   = useState(0);
  const [feedback, setFeedback] = useState('');

  // Results tracking
  const [results,       setResults]       = useState<QuestionResult[]>([]);
  const reviewQueueRef                    = useRef<Question[]>([]);
  const [reviewQueue,   setReviewQueue]   = useState<Question[]>([]);
  const [reviewIndex,   setReviewIndex]   = useState(0);
  const [reviewResults, setReviewResults] = useState<QuestionResult[]>([]);

  // Animations
  const [showXpFloat,      setShowXpFloat]      = useState(false);
  // The XP the server credited for the answer on screen (null until it replies, or when it
  // credited none): the "+XP" pill and float show this, never a fixed number.
  const [answerXp, setAnswerXp] = useState<number | null>(null);
  const [showMiniConfetti, setShowMiniConfetti] = useState(false);

  // Similar question (fetched on wrong answer for "Practice Similar" button)
  // similarQ removed — replaced by bonus question system

  // Speed drill timer
  const [speedRemaining,   setSpeedRemaining]   = useState<number>(SPEED_DRILL_MS);
  const [speedTimedOut,    setSpeedTimedOut]    = useState(false);
  const speedTimerRef      = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentQuestionRef = useRef<Question | null>(null);

  // Offline resilience
  const [isOnline, setIsOnline] = useState(true);

  const sessionSavedRef = useRef(false);

  // ── Adaptive fetching refs ──────────────────────────────────────────────────
  // Stable ref for studentId so callbacks never capture a stale closure.
  const studentIdRef      = useRef<string | null>(null);
  // Pre-fetched next question (fetched once the answer just given is saved).
  const prefetchRef       = useRef<Question | null>(null);
  const isFetchingRef     = useRef(false);
  // Every answer being saved goes through this gate, and the next question is
  // asked for only once they are saved (capped): the server picks it from the
  // recorded answers (the topic ladder, the streak rules). See src/lib/practice/saveGate.ts.
  const [saveGate] = useState(createSaveGate);
  // With a picked level the saved answers cannot change the pick: no waiting,
  // and the next question may be fetched before the one on screen is answered.
  const waitsForSave = nextWaitsForSave(level);
  // BUG 2 FIX: Guard against double-advance (two "Got it!" buttons, timer + tap, etc.)
  const isAdvancingRef    = useRef(false);
  // BUG 1 FIX: Track every question ID served in this lesson so we never repeat.
  const seenQuestionIdsRef = useRef<Set<string>>(new Set());
  // Confidence check: the child's answer to "Could you solve these?" on the intro.
  // Asked once per topic per day; nudges the difficulty of the first few questions.
  const confidenceRef = useRef<'low' | 'medium' | 'high' | null>(null);
  // What the child built/tapped/dragged on an interactive question (JSON string),
  // captured just before handleAnswer runs so the server can grade the real answer.
  const interactiveAnswerRef = useRef<string | null>(null);
  // Set when the confidence answer arrives while the next question is still being
  // fetched: that fetch was made without the answer, so its result is thrown away.
  const discardPrefetchRef = useRef(false);
  const [askConfidence, setAskConfidence] = useState(false);
  // Feature 1: count wrong attempts per question → trigger stuck-coach on 2nd miss.
  const wrongCountByQuestionRef = useRef<Map<string, number>>(new Map());
  const [showCoach, setShowCoach] = useState(false);
  // The next question could not be fetched, even after the automatic tries:
  // the kind "try again" screen shows.
  const [fetchRetry, setFetchRetry] = useState(false);
  // The loading screen has been up a few seconds: a calm "still getting it" line.
  const [slowLoading, setSlowLoading] = useState(false);
  // "Try again" is fetching: a second tap does nothing (no question added twice).
  const retryInFlightRef = useRef(false);
  // The fetch ahead that is still running (it never rejects), and whether the
  // last one gave up after all its tries. Moving on waits for it rather than
  // sending a second request alongside it.
  const prefetchPromiseRef = useRef<Promise<void> | null>(null);
  const prefetchFailedRef = useRef(false);
  // Goes up each time the lesson starts again: a fetch from the old lesson is ignored.
  const fetchGenRef = useRef(0);
  // Aborted when the page closes, so no fetch keeps trying for a page that is gone.
  const pageAbortRef = useRef<AbortController | null>(null);
  // The fetch that did not work was the first question of a restarted lesson
  // ("Practise again"): Retry starts that lesson again.
  const retryRestartsRef = useRef(false);
  // The session could not be loaded at all (as opposed to: this topic has no questions).
  const [loadFailed, setLoadFailed] = useState(false);

  // Animated walkthrough
  const [showWalkthrough,    setShowWalkthrough]    = useState(false);
  const [walkthroughClosed,  setWalkthroughClosed]  = useState(false);
  const [sparkyToast,        setSparkyToast]        = useState(false);

  // Step player sheet (phones and tablets; wide screens show the steps in the side pane)
  const [showSteps, setShowSteps] = useState(false);
  const resultSheetRef = useRef<HTMLDivElement | null>(null);
  // Working space sheet (phones and tablets): hints and the pencil pad before answering
  const [showWork, setShowWork] = useState(false);
  // The lesson sheet ("See it move"), opened from the result panel after answering
  const [showTeach, setShowTeach] = useState(false);
  const showTeachRef = useRef(false);
  showTeachRef.current = showTeach;
  // How many working panes have a lesson playing (0 or 1 in practice).
  const [paneLessons, setPaneLessons] = useState(0);
  const paneLessonsRef = useRef(0);
  const onPaneLesson = useCallback((open: boolean) => {
    paneLessonsRef.current = Math.max(0, paneLessonsRef.current + (open ? 1 : -1));
    setPaneLessons(paneLessonsRef.current);
  }, []);
  // The `teach` link ("let me explain a question you missed"): the session opens
  // on that question with its lesson already playing.
  //   'lesson'  the lesson is on screen, over the question
  //   'after'   the lesson is closed: a similar question is offered
  //   'off'     an ordinary session (always, once the session moves on)
  const [linked, setLinked] = useState<'off' | 'lesson' | 'after'>('off');
  const linkedRef = useRef<'off' | 'lesson' | 'after'>('off');
  linkedRef.current = linked;
  // A lesson is on screen somewhere: the tutor keeps quiet meanwhile.
  const lessonOpen = paneLessons > 0 || showTeach || linked === 'lesson';

  // ── The tutor's reactions ───────────────────────────────────────────────────
  // One short line when a question appears, on a right answer, a miss, a hint,
  // a long pause and the end of the session. Deterministic lines only: whether
  // an answer is right is decided elsewhere and passed in.
  const tutor = useTutorVoice();
  const tutorRef = useRef(tutor);
  tutorRef.current = tutor;
  const [tutorCaption, setTutorCaption] = useState('');
  const tutorTurnRef      = useRef(0);
  const tutorNameRef      = useRef('');
  const tutorTopicRef     = useRef('');
  tutorNameRef.current  = studentName;
  // The topic's name, not its id (the name falls back to the id when it is not found).
  tutorTopicRef.current = focusNode ? focusNode.name : topicName !== topicId ? topicName : '';
  const tutorFirstRef     = useRef(true);
  const questionShownAtRef = useRef(0);
  // Time the page was hidden (another tab, a locked screen) while this question
  // was open, so it is not counted as time spent on the question.
  const hiddenMsRef       = useRef(0);
  const hiddenSinceRef    = useRef(0);
  const missesInARowRef   = useRef(0);
  const idleSaidForRef    = useRef<string | null>(null);
  const sessionEndSaidRef = useRef(false);
  const tutorReact = useCallback((event: TutorEvent) => {
    // Never over a lesson. (A new question always closes the lesson sheet.)
    if (paneLessonsRef.current > 0) return;
    // The session opened straight on a lesson: it is the one talking.
    if (linkedRef.current === 'lesson') return;
    if (showTeachRef.current && event.kind !== 'question') return;
    tutorTurnRef.current += 1;
    const line = tutorRef.current.react(event, {
      name: tutorNameRef.current || undefined,
      topicName: tutorTopicRef.current || undefined,
      turn: tutorTurnRef.current,
    });
    // A new question clears the last line even when the tutor has nothing to say.
    if (line || event.kind === 'question') setTutorCaption(line);
  }, []);
  // True from the start of the review round until the lesson is restarted. The
  // phase alone cannot say this: answering a review question moves it to 'result'.
  const [inReview, setInReview] = useState(false);

  // ── Bonus "Repeat Similar" question system ──────────────────────────────────
  const [bonusMode,      setBonusMode]      = useState<BonusMode>('off');
  const [bonusQuestion,  setBonusQuestion]  = useState<Question | null>(null);
  const [bonusSelected,  setBonusSelected]  = useState<AnswerKey | null>(null);
  const [bonusCorrect,   setBonusCorrect]   = useState(false);
  const [bonusFeedback,  setBonusFeedback]  = useState('');
  const [bonusHintLevel, setBonusHintLevel] = useState(0);
  const [bonusHintUsed,  setBonusHintUsed]  = useState(false);
  const bonusServedRef         = useRef(0);
  const bonusCountByOriginRef  = useRef(new Map<string, number>());
  const bonusOriginRef         = useRef<Question | null>(null);
  const bonusOriginCorrectRef  = useRef(false);

  // Concept journey "What's Next" suggestions
  const practiceAccuracy = results.length > 0
    ? Math.round((results.filter((r) => r.wasCorrect).length / results.length) * 100)
    : 0;
  const whatsNextSuggestions = useConceptSuggestions(
    conceptId, 'practice', phase === 'complete', practiceAccuracy,
  );

  // ── Usage tracking ──────────────────────────────────────────────────────────
  const [usageInfo, setUsageInfo] = useState<{ used: number; limit: number }>({ used: 0, limit: 0 });
  const heartbeatRef      = useRef<ReturnType<typeof setInterval> | null>(null);
  const heartbeatPhaseRef = useRef(false);

  // ── Trial gate ──────────────────────────────────────────────────────────────
  const [trialStatus, setTrialStatus]           = useState<TrialStatus | null>(null);
  const trialStatusRef                          = useRef<TrialStatus | null>(null);
  const [sessionQuestionsAnswered, setSessionQuestionsAnswered] = useState(0);
  const sessionQuestionsAnsweredRef             = useRef(0);

  // One controller for the life of the page (made again if React mounts it twice).
  useEffect(() => {
    const controller = new AbortController();
    pageAbortRef.current = controller;
    return () => controller.abort();
  }, []);

  // Fetch one adaptive question from the server.
  // Passes the full set of seen question IDs so the server excludes them too.
  //
  // Resolves with the question, or with `null` when the server says there are
  // no more questions (HTTP 404). REJECTS when the question could not be
  // fetched at all (no connection, every try timed out, signed out, a server
  // hiccup): that is never "the lesson is finished", so callers show the
  // Retry screen. It also rejects (with an AbortError) when the page closes.
  //
  // A slow or failed try is tried again by itself (up to three tries, about
  // twenty seconds) before anything rejects. Trying again is safe: the route
  // only reads, and the address (with the seen ids) is built once, so a try
  // that was given up on can never put a question on screen.
  //
  // It first waits for the answers already given to be saved (at most
  // SAVE_WAIT_CAP_MS), so the server picks with every first answer counted;
  // not with a picked level, where the saved answers cannot change the pick.
  const fetchOneAdaptive = useCallback(async (): Promise<Question | null> => {
    const sid = studentIdRef.current;
    if (!sid) return null;
    if (waitsForSave) await saveGate.settled();
    const excludeParam = Array.from(seenQuestionIdsRef.current).join(',');
    const subTopicEncoded = subTopicParam ? `&subTopic=${encodeURIComponent(subTopicParam)}` : '';
    const confidence = confidenceRef.current;
    const confidenceEncoded = confidence === 'low' || confidence === 'high' ? `&confidence=${confidence}` : '';
    const url = `/api/questions/next?topicId=${topicId}${subTopicEncoded}${chapterEncoded}${levelEncoded}${confidenceEncoded}${excludeParam ? `&exclude=${excludeParam}` : ''}`;
    const res = await fetchWithRetry(url, {}, { signal: pageAbortRef.current?.signal });
    // The server's "no more questions": the one case that ends the lesson.
    if (res.status === 404) {
      if (levelEncoded && (await levelRanOut(res))) setLevelRunOut(true);
      return null;
    }
    if (res.status === 401) {
      // Signed out: the child signs in again and comes back.
      router.replace('/student/login');
      throw questionFetchFailure('signed out');
    }
    if (!res.ok) throw questionFetchFailure(`status ${res.status}`);
    const q = (await res.json()) as PracticeQuestion;
    if (q.chapterAllSeen === true) setChapterAllSeen(true);
    // Keep the newest ladder the server sent (display only).
    const nextLadder = ladderOf(q);
    if (nextLadder) {
      const answered = answeredLadderRef.current;
      const before = preAnswerLadderRef.current;
      answeredLadderRef.current = null;
      preAnswerLadderRef.current = null;
      // The next question can be picked before the answer just given is saved.
      // Then the server's ladder is exactly the one from before that answer:
      // keep the moved-on one. Any other ladder is the server's word, a step
      // back included, and is shown.
      const notCaughtUp =
        answered !== null && before !== null &&
        sameLadderPlace(nextLadder, before) && ladderBehind(nextLadder, answered);
      if (!notCaughtUp) setLadder(nextLadder);
    }
    // Client-side duplicate guard: reject if we've already shown this question
    if (seenQuestionIdsRef.current.has(q.id)) return null;
    return q;
  }, [topicId, subTopicParam, chapterEncoded, levelEncoded, router, waitsForSave, saveGate]);

  // Ask the confidence question at most once per topic per day, and never on
  // the topic ladder (it would change nothing there).
  useEffect(() => {
    if (onLadderPath || level) {
      setAskConfidence(false);
      return;
    }
    try {
      const askedOn = localStorage.getItem(confidenceKey);
      setAskConfidence(askedOn !== new Date().toDateString());
    } catch {
      setAskConfidence(false);
    }
  }, [confidenceKey, onLadderPath, level]);

  // Kick off a background prefetch of the next question.
  const prefetchNext = useCallback(() => {
    if (isFetchingRef.current || prefetchRef.current) return;
    isFetchingRef.current = true;
    prefetchFailedRef.current = false;
    const gen = fetchGenRef.current;
    const run = (): Promise<void> =>
      fetchOneAdaptive().then((q) => {
        // The lesson started again meanwhile: this question belongs to the old one.
        if (gen !== fetchGenRef.current) return;
        // Picked before the child answered the confidence question: fetch again with it.
        if (discardPrefetchRef.current) {
          discardPrefetchRef.current = false;
          return run();
        }
        // Reject the prefetch if it's already in our seen set (race with DB timing)
        if (q && seenQuestionIdsRef.current.has(q.id)) {
          prefetchRef.current  = null;
        } else {
          prefetchRef.current  = q;
        }
        isFetchingRef.current = false;
      }).catch((err) => {
        if (gen !== fetchGenRef.current) return;
        // The fetch ahead did not work, even after its tries. Nothing is shown
        // for that now: moving on shows the Retry screen (or, if the fetch had
        // already finished by then, fetches again).
        discardPrefetchRef.current = false;
        prefetchRef.current   = null;
        prefetchFailedRef.current = !isAbortError(err);
        isFetchingRef.current = false;
      });
    const running: Promise<void> = run().finally(() => {
      if (prefetchPromiseRef.current === running) prefetchPromiseRef.current = null;
    });
    prefetchPromiseRef.current = running;
  }, [fetchOneAdaptive]);

  // BUG 1 FIX: Register each new question in the seen-IDs set the moment it is displayed.
  useEffect(() => {
    const id = phase === 'reviewing' ? reviewQueue[reviewIndex]?.id : questions[qIndex]?.id;
    if (id) seenQuestionIdsRef.current.add(id);
  }, [phase, reviewQueue, reviewIndex, questions, qIndex]);

  // BUG 2 FIX: Reset the advance guard when a new answering phase begins.
  // A review question counts too: without this the guard set by the last lesson
  // question would still be up, and Continue would do nothing during the review.
  useEffect(() => {
    if (phase === 'answering' || phase === 'reviewing') {
      isAdvancingRef.current = false;
      setFetchRetry(false);
    }
  }, [phase, qIndex, reviewIndex]);

  // The loading screen has been up a few seconds (the fetch is still trying):
  // add the calm "still getting it" line. Starts again after "Try again".
  useEffect(() => {
    setSlowLoading(false);
    if (phase !== 'loading' || fetchRetry) return;
    const timer = setTimeout(() => setSlowLoading(true), SLOW_LOAD_MS);
    return () => clearTimeout(timer);
  }, [phase, fetchRetry]);

  // Keep heartbeatPhaseRef in sync so the interval callback knows whether to fire.
  useEffect(() => {
    heartbeatPhaseRef.current = ['answering', 'result', 'review_intro', 'reviewing'].includes(phase);
  }, [phase]);

  // ── Offline attempt queue helpers ──────────────────────────────────────────
  interface AttemptPayload {
    questionId: string; topicId: string;
    selected: string; isCorrect: boolean; hintUsed: number;
    misconceptionType?: string | null;
    isBonusQuestion?: boolean;
    parentQuestionId?: string | null;
    /** JSON answer of an interactive question, graded by the server. */
    interactiveAnswer?: string;
    /**
     * Time from the question appearing to the answer being chosen. Stored for
     * the mastery "speed" figure only: XP is decided by the server's own timer.
     */
    timeTakenMs?: number;
    /**
     * When the answer was given (ISO time). Set only on an answer that waits
     * in the offline queue, so the server can time it and put it on the right
     * day when it is sent later.
     */
    answeredAt?: string;
  }

  /** The answers waiting to be sent. An unreadable store counts as empty. */
  function readAttemptQueue(): AttemptPayload[] {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(ATTEMPT_QUEUE_KEY) ?? '[]');
      return Array.isArray(parsed) ? (parsed as AttemptPayload[]) : [];
    } catch {
      return [];
    }
  }

  function queueAttempt(p: AttemptPayload) {
    const stamped: AttemptPayload = p.answeredAt ? p : { ...p, answeredAt: new Date().toISOString() };
    try {
      localStorage.setItem(ATTEMPT_QUEUE_KEY, JSON.stringify(readAttemptQueue().concat([stamped])));
    } catch (err) {
      logError('[practice] queue attempt', err);
    }
  }

  /**
   * True when sending the same answer again later could work: the server was
   * busy, or the child was signed out. A 400 or 404 will never be accepted.
   */
  function worthSendingAgain(status: number): boolean {
    return status === 401 || status === 408 || status === 429 || status >= 500;
  }

  // Sends the waiting answers. Each one leaves the queue only when the server
  // has taken it (or has said it never will); the rest wait for the next time.
  function flushAttemptQueue() {
    const waiting = readAttemptQueue();
    if (!waiting.length) return;
    // Taken out first, so two flushes close together never send an answer twice.
    try { localStorage.removeItem(ATTEMPT_QUEUE_KEY); } catch { /* storage unavailable */ }
    // One at a time, oldest first: the server times each answer from the one
    // before it, so they must arrive in the order they were given.
    waiting.reduce<Promise<void>>(
      (prev, p) => prev.then(() =>
        fetch('/api/attempts', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(p),
        })
          .then((r) => { if (!r.ok && worthSendingAgain(r.status)) queueAttempt(p); })
          .catch((err) => { logError('[practice] send queued attempt', err); queueAttempt(p); }),
      ),
      Promise.resolve(),
    );
  }

  // Resolves once the answer has been saved, or has been put in the queue
  // (never rejects). It is tracked by the save gate, so the next question is
  // fetched after it (see fetchOneAdaptive).
  function submitAttempt(payload: AttemptPayload, onXpAwarded?: (xp: number) => void): Promise<void> {
    // If it has to wait in the queue, it keeps the time it was really given.
    const forQueue: AttemptPayload = { ...payload, answeredAt: new Date().toISOString() };
    if (!navigator.onLine) {
      queueAttempt(forQueue);
      return Promise.resolve();
    }
    const saved = fetch('/api/attempts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then((r) => {
        if (r.ok) return r.json();
        if (worthSendingAgain(r.status)) queueAttempt(forQueue);
        return null;
      })
      .then((data) => {
        if (data?.xpCapped === true) setXpCapped(true);
        if (onXpAwarded && data?.xpAwarded) onXpAwarded(data.xpAwarded);
      })
      .catch((err) => { logError('[practice] save attempt', err); queueAttempt(forQueue); });
    saveGate.track(saved);
    return saved;
  }

  // ── Online / offline listeners ─────────────────────────────────────────────
  useEffect(() => {
    const goOffline = () => setIsOnline(false);
    const goOnline  = () => { setIsOnline(true); flushAttemptQueue(); };
    window.addEventListener('offline', goOffline);
    window.addEventListener('online',  goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online',  goOnline);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Usage heartbeat: 60s interval, counts practice minutes ─────────────────
  useEffect(() => {
    if (!studentId) return;

    const interval = setInterval(async () => {
      // Only send heartbeat when actively in lesson (not on loading/limit/complete)
      if (!heartbeatPhaseRef.current) return;
      try {
        const res = await fetch('/api/usage/heartbeat', {
          method:  'POST',
          headers: { 'content-type': 'application/json' },
          body:    JSON.stringify({}),
        });
        if (res.ok) {
          const data = await res.json() as { allowed: boolean; used: number; limit: number };
          setUsageInfo({ used: data.used, limit: data.limit });
          if (!data.allowed) setPhase('usage_limit');
        }
      } catch { /* ignore transient network errors */ }
    }, 60_000);

    heartbeatRef.current = interval;
    return () => {
      clearInterval(interval);
      heartbeatRef.current = null;
      // Best-effort beacon on tab close/navigate so the last partial minute is counted
      if (heartbeatPhaseRef.current && navigator.sendBeacon) {
        navigator.sendBeacon('/api/usage/heartbeat', '{}');
      }
    };
  }, [studentId]); // run once per student session

  // ── Speed drill countdown ──────────────────────────────────────────────────
  useEffect(() => {
    if (!isSpeedMode || phase !== 'answering') {
      if (speedTimerRef.current) { clearInterval(speedTimerRef.current); speedTimerRef.current = null; }
      return;
    }
    setSpeedRemaining(SPEED_DRILL_MS);
    setSpeedTimedOut(false);
    const start = Date.now();
    speedTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - start;
      const left    = Math.max(0, SPEED_DRILL_MS - elapsed);
      setSpeedRemaining(left);
      if (left <= 0) {
        clearInterval(speedTimerRef.current!);
        speedTimerRef.current = null;
        setSpeedTimedOut(true); // Handled via effect below
      }
    }, 200);
    return () => { if (speedTimerRef.current) { clearInterval(speedTimerRef.current); speedTimerRef.current = null; } };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSpeedMode, phase, qIndex, reviewIndex]);

  // Keep a stable ref to current question for timeout handler
  useEffect(() => { currentQuestionRef.current = currentQuestion ?? null; });

  // When speed timer expires, auto-submit a wrong answer
  useEffect(() => {
    if (!speedTimedOut || phase !== 'answering') return;
    setSpeedTimedOut(false);
    const q = currentQuestionRef.current;
    if (!q) return;
    // Pick a random answer that is NOT the correct one
    const wrongOptions = (['A', 'B', 'C', 'D'] as AnswerKey[]).filter((k) => k !== q.correctAnswer);
    const wrongKey = wrongOptions[Math.floor(Math.random() * wrongOptions.length)];
    handleAnswer(wrongKey, false, true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speedTimedOut]);

  // ── Save session data when lesson completes ────────────────────────────────
  useEffect(() => {
    if (phase !== 'complete' || sessionSavedRef.current) return;
    sessionSavedRef.current = true;
    const allResults = [...results, ...reviewResults];
    const correct    = allResults.filter((r) => r.wasCorrect).length;
    const accuracy   = allResults.length > 0
      ? Math.round((correct / allResults.length) * 100)
      : 0;
    saveSessionData(topicId, accuracy, subTopicParam);
    track('lesson_completed', { topicId, accuracy });
  }, [phase, results, reviewResults, topicId, subTopicParam]);

  // ── Helpers ────────────────────────────────────────────────────────────────
  // Still reviewing while the result of a review question is showing, so the
  // result panel shows that question and Continue moves on through the review.
  const isReviewing      = phase === 'reviewing' || (phase === 'result' && inReview);
  const currentQuestion  = isReviewing ? reviewQueue[reviewIndex] : questions[qIndex];

  // ── Publish screen context for the Sparky widget ────────────────────────────
  // SAFETY: text only — NEVER the correctAnswer — so Sparky can guide without
  // ever being handed the answer on a live graded question.
  // The question the child is actually looking at: a "try a similar one" question
  // sits on top of the main one, and no question shows on the intro or finish screens.
  const bonusShown = (bonusMode === 'answering' || bonusMode === 'result') && bonusQuestion !== null;
  const mainShown = phase === 'answering' || phase === 'result' || phase === 'reviewing';
  const shownQuestion = bonusShown ? bonusQuestion : mainShown ? currentQuestion : null;
  // After the help ladder's second go, the pick on screen is the second one.
  const mainPick = phase === 'result' ? (retryPick ?? selected) : null;
  const mainRight = phase === 'result' && retryPick ? retry === 'right' : lastCorrect;
  const shownPick = bonusShown ? (bonusMode === 'result' ? bonusSelected : null) : mainPick;
  const shownRight = bonusShown ? bonusCorrect : mainRight;
  useEffect(() => {
    if (!shownQuestion) {
      clearScreenContext();
      return;
    }
    const options = [shownQuestion.option1, shownQuestion.option2, shownQuestion.option3, shownQuestion.option4];
    const pickIndex = shownPick ? 'ABCD'.indexOf(shownPick) : -1;
    publishScreenContext({
      screen: 'practice',
      questionId: shownQuestion.id,
      topicName: topicName || undefined,
      questionText: shownQuestion.questionText,
      // Interactive questions (tap, drag, build) have no A-D choices to list.
      options: shownQuestion.interactionType ? undefined : options,
      chosen: pickIndex >= 0 && !shownQuestion.interactionType ? options[pickIndex] : undefined,
      outcome: shownPick ? (shownRight ? 'right' : 'not yet') : undefined,
      chapterName: chapterName || undefined,
    });
  }, [shownQuestion, shownPick, shownRight, topicName, chapterName]);

  // Clear context when leaving the practice page.
  useEffect(() => () => clearScreenContext(), []);

  // ── Step player sheet ───────────────────────────────────────────────────────
  // A different question on screen: put the sheet away.
  const shownQuestionId = shownQuestion ? shownQuestion.id : null;
  useEffect(() => { setShowSteps(false); setShowTeach(false); }, [shownQuestionId]);
  // A new question: what was built or tapped on the last one is not its answer.
  useEffect(() => { interactiveAnswerRef.current = null; }, [shownQuestionId]);

  // Does the question on screen have an "Explain it to me" lesson? One light
  // call per question (yes or no, never the lesson itself); the working pane
  // asks the same thing and shares the answer.
  const teachAvailable = useTeachAvailable(shownQuestionId) === 'yes';

  // The working space sheet is for before answering: put it away for a new
  // question and as soon as this one is answered (a speed drill can time out under it).
  // During the second go the main question is open again: its answer is not on screen yet.
  const shownAnswered = bonusShown ? bonusMode === 'result' : phase === 'result' && retry !== 'open';
  useEffect(() => { setShowWork(false); }, [shownQuestionId, shownAnswered]);

  // Escape closes whichever sheet is open.
  useEffect(() => {
    if (!showSteps && !showWork && !showTeach && linked !== 'lesson') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSteps(false);
        setShowWork(false);
        setShowTeach(false);
        setLinked((l) => (l === 'lesson' ? 'after' : l));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showSteps, showWork, showTeach, linked]);

  // ── The tutor reacts ────────────────────────────────────────────────────────
  // A question appears.
  useEffect(() => {
    if (!shownQuestionId || shownAnswered) return;
    questionShownAtRef.current = Date.now();
    hiddenMsRef.current = 0;
    hiddenSinceRef.current = document.hidden ? Date.now() : 0;
    const first = tutorFirstRef.current;
    tutorFirstRef.current = false;
    tutorReact({ kind: 'question', first });
  }, [shownQuestionId, shownAnswered, tutorReact]);

  // Keep a running total of the time the page is hidden, for the time taken per question.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        hiddenSinceRef.current = Date.now();
      } else if (hiddenSinceRef.current) {
        hiddenMsRef.current += Date.now() - hiddenSinceRef.current;
        hiddenSinceRef.current = 0;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // A long pause on an open question: one nudge per question, after about 40
  // seconds with no tap or key press. Not while a lesson plays. And not once
  // the child has started writing on the pencil pad (a canvas): from then on
  // the board coach is the one who speaks about a pause, so the two never
  // talk over each other.
  useEffect(() => {
    if (!shownQuestionId || shownAnswered || lessonOpen) return;
    if (idleSaidForRef.current === shownQuestionId) return;
    const id = shownQuestionId;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const arm = (e?: Event) => {
      if (timer) clearTimeout(timer);
      timer = null;
      const target = e && e.type === 'pointerdown' ? (e.target as HTMLElement | null) : null;
      if (target && target.tagName === 'CANVAS') idleSaidForRef.current = id;
      if (idleSaidForRef.current === id) return;
      timer = setTimeout(() => {
        timer = null;
        idleSaidForRef.current = id;
        tutorReact({ kind: 'idle', seconds: IDLE_SECONDS });
      }, IDLE_SECONDS * 1000);
    };
    window.addEventListener('pointerdown', arm);
    window.addEventListener('keydown', arm);
    arm();
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('pointerdown', arm);
      window.removeEventListener('keydown', arm);
    };
  }, [shownQuestionId, shownAnswered, lessonOpen, tutorReact]);

  // The session ends (the lesson is finished).
  useEffect(() => {
    if (phase === 'answering' || phase === 'reviewing') sessionEndSaidRef.current = false;
    if (phase !== 'complete') return;
    if (sessionEndSaidRef.current) return;
    sessionEndSaidRef.current = true;
    const all = results.concat(reviewResults);
    let right = 0;
    for (let i = 0; i < all.length; i++) {
      if (all[i].wasCorrect) right += 1;
    }
    tutorReact({ kind: 'sessionEnd', correct: right, total: all.length });
  }, [phase, results, reviewResults, tutorReact]);

  // A lesson opens: the tutor stops talking at once.
  useEffect(() => {
    if (lessonOpen) tutorRef.current.stop();
  }, [lessonOpen]);

  // The result sits in the question card under the options (every screen size), so bring it into view.
  useEffect(() => {
    if (phase !== 'result') return;
    const el = resultSheetRef.current;
    if (!el) return;
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [phase, retry]);

  // The second go opens: bring the kind line and the hint into view, above the options.
  useEffect(() => {
    if (retry !== 'open') return;
    const el = retryNudgeRef.current;
    // To the top of the screen (under the header), so the options below it stay in view.
    if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [retry]);

  // ── Boot ───────────────────────────────────────────────────────────────────
  // Fetch one adaptive question at a time. Questions are served by the adaptive
  // engine (/api/questions/next): streak/difficulty use today's DB attempts, while
  // repeats are avoided across a rolling multi-day window (plus this session's set).
  useEffect(() => {
    const sid = localStorage.getItem('mathspark_student_id');
    if (!sid) { router.replace('/start'); return; }
    setStudentId(sid);
    studentIdRef.current = sid;
    setStudentName(localStorage.getItem('mathspark_student_name') ?? '');

    // The `teach` link ("let me explain a question you missed") is used once. It
    // is taken out of the address straight away (no navigation, no reload), so a
    // reload or coming back starts ordinary practice, not the same lesson again.
    // Done a tick later, once the router is certainly ready to be told.
    const teachId = searchParams.get('teach') ?? '';
    if (searchParams.get('teach') !== null) {
      const bootPath = window.location.pathname;
      setTimeout(() => {
        if (window.location.pathname !== bootPath) return; // already on another screen
        const rest = new URLSearchParams(window.location.search);
        if (!rest.has('teach')) return;
        rest.delete('teach');
        const restQs = rest.toString();
        window.history.replaceState(null, '', `${bootPath}${restQs ? `?${restQs}` : ''}`);
      }, 0);
    }
    // Not in a speed drill: its timer would run under the lesson.
    const wantLinked = teachId !== '' && teachId.length <= 50 && !isSpeedMode;

    // Answers given offline last time (or not taken by the server) go out now.
    if (navigator.onLine) flushAttemptQueue();

    // First question from the adaptive engine. A 404 means the topic has no
    // questions; anything else that is not OK means it could not be loaded.
    // Tried up to three times (about twenty seconds) before the "didn't load" screen.
    let topicIsEmpty = false;
    const signal = pageAbortRef.current?.signal;
    const fetchFirst = (): Promise<PracticeQuestion> =>
      fetchWithRetry(
        `/api/questions/next?topicId=${topicId}${subTopicParam ? `&subTopic=${encodeURIComponent(subTopicParam)}` : ''}${chapterEncoded}${levelEncoded}`,
        {},
        { signal },
      )
        .then(async (r) => {
          if (r.status === 404) {
            topicIsEmpty = true;
            if (levelEncoded && (await levelRanOut(r))) setLevelRunOut(true);
          }
          // Signed out: the child signs in again and comes back.
          if (r.status === 401) router.replace('/student/login');
          if (!r.ok) throw new Error('fetch failed');
          return r.json() as Promise<PracticeQuestion>;
        });

    // With a `teach` link, the question to explain comes first. If it cannot be
    // served (unknown, switched off, no lesson, a test in progress, or the
    // request itself fails), ordinary practice starts instead, with no message.
    const loadFirst = async (): Promise<{ q: Question; linked: boolean }> => {
      if (wantLinked) {
        try {
          const r = await fetchWithRetry(
            `/api/questions/explain?questionId=${encodeURIComponent(teachId)}` +
            `&topicId=${encodeURIComponent(topicId)}` +
            (subTopicParam ? `&subTopic=${encodeURIComponent(subTopicParam)}` : ''),
            {},
            { ...ONE_TRY, signal },
          );
          if (r.ok) {
            const q = (await r.json()) as Question;
            if (q && q.id === teachId) return { q, linked: true };
          }
        } catch (err) {
          // The page closed: stop here. Anything else: ordinary practice below.
          if (isAbortError(err)) throw err;
        }
      }
      const q = await fetchFirst();
      if (q.chapterAllSeen === true) setChapterAllSeen(true);
      const firstLadder = ladderOf(q);
      if (firstLadder) setLadder(firstLadder);
      return { q, linked: false };
    };

    Promise.all([
      // Gate check — fails open (allowed: true) so API errors never block students
      // (One try with a time limit, so a slow check can never hold the lesson up.)
      fetchWithRetry('/api/usage/check', {}, { ...ONE_TRY, signal })
        .then((r) => r.ok ? r.json() : { allowed: true, used: 0, limit: 0, trial: null })
        .catch((err) => {
          // The page closed (or React set it up twice in development): not a fault,
          // so not logged. A time-out or a failed check is (RetriesUsedUpError).
          if (!isAbortError(err)) logError('[practice] usage check', err);
          return { allowed: true, used: 0, limit: 0, trial: null };
        }),
      fetchWithRetry('/api/topics', {}, { signal })
        .then((r) => { if (!r.ok) throw new Error('Topics fetch failed'); return r.json(); }),
      loadFirst(),
    ])
      .then(([usageData, topics, first]: [{ allowed: boolean; used: number; limit: number; trial: TrialStatus | null }, Array<{ id: string; name: string }>, { q: Question; linked: boolean }]) => {
        const firstQ = first.q;
        const t = topics.find((x) => x.id === topicId);
        setTopicName(t?.name ?? topicId);
        setUsageInfo({ used: usageData.used, limit: usageData.limit });

        // Store trial status
        const trialData = usageData.trial ?? null;
        trialStatusRef.current = trialData;
        setTrialStatus(trialData);

        // Trial gate: soft-blocked (exhausted + already used daily free question)
        if (trialData && !trialData.isSubscribed) {
          const softBlocked = trialData.lifetimeQuestions >= 10 && trialData.todayQuestions >= 1;
          if (softBlocked) {
            setPhase('trial_limit');
            return;
          }
        }

        if (!usageData.allowed) {
          setPhase('usage_limit');
          return;
        }
        setQuestions([firstQ]);
        if (first.linked) {
          // The child asked Sparky to explain this one: no intro screen, straight
          // to the question with its lesson playing. The lesson shows the whole
          // solution, so it counts as the strongest hint, exactly as when
          // "Explain it to me" is taken before answering in the working space.
          tookLessonBeforeAnswer();
          setLinked('lesson');
          setPhase('answering');
        } else {
          setPhase('intro');
        }
        // With a picked level the second question can be fetched now (the answer
        // to the first cannot change it). Otherwise it is fetched once the first
        // answer is saved (handleAnswer), so the server picks it with that answer counted.
        if (!waitsForSave) prefetchNext();
      })
      .catch((err) => {
        // The page closed (or React set it up twice in development): nothing to show.
        if (isAbortError(err)) return;
        logError('[practice] init fetch', err);
        setLoadFailed(!topicIsEmpty);
        setPhase('error');
      });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId]);

  // ── Advance to next question ───────────────────────────────────────────────
  // Questions are fetched one at a time from the adaptive engine.
  // We pre-fetch the next question once the user's answer is saved, so the advance
  // is instant in the common case; a brief loading screen covers the rare miss.
  const advance = useCallback(() => {
    // BUG 2 FIX: Prevent double-advance from two "Got it!" buttons, timer+tap, etc.
    if (isAdvancingRef.current) return;
    isAdvancingRef.current = true;

    // Sample mode gate: max 5 questions
    if (isSampleMode && sessionQuestionsAnsweredRef.current >= SAMPLE_LIMIT) {
      setPhase('trial_limit');
      return;
    }

    // Trial gate: if student has used 10+ questions total, show trial_limit
    const ts = trialStatusRef.current;
    if (ts && !ts.isSubscribed) {
      const lifetimeNow = ts.lifetimeQuestions + sessionQuestionsAnsweredRef.current;
      if (lifetimeNow >= 10) {
        setPhase('trial_limit');
        return;
      }
    }

    setSelected(null);
    setLastCorrect(false);
    setRetry('none');
    setRetryPick(null);
    setHintLevel(0);
    setHintUsed(false);
    setShowWalkthrough(false);
    setWalkthroughClosed(false);
    setSparkyToast(false);
    setBonusMode('off');
    setBonusQuestion(null);
    setBonusSelected(null);
    bonusOriginRef.current = null;
    // Moving on from the explained question: an ordinary session from here.
    setLinked('off');

    if (isReviewing) {
      const nextRev = reviewIndex + 1;
      if (nextRev >= reviewQueueRef.current.length) {
        setPhase('complete');
      } else {
        setReviewIndex(nextRev);
        setPhase('reviewing');
      }
    } else {
      const nextIdx = qIndex + 1;
      if (nextIdx >= LESSON_SIZE) {
        // Lesson complete
        if (reviewQueueRef.current.length > 0) {
          setPhase('review_intro');
        } else {
          setPhase('complete');
        }
      } else {
        // BUG 1 FIX: Validate the prefetched question is not a duplicate before using it.
        const prefetched = prefetchRef.current;
        const prefetchedIsValid = prefetched && !seenQuestionIdsRef.current.has(prefetched.id);
        // The fetch ahead is still running: wait for it (the loading screen
        // covers the gap) instead of sending a second request beside it.
        const inFlight = !prefetchedIsValid && isFetchingRef.current ? prefetchPromiseRef.current : null;
        const gen = fetchGenRef.current;

        // Shows the kind "try again" screen.
        const offerRetry = () => {
          retryRestartsRef.current = false;
          setFetchRetry(true);
          setPhase('loading');
          isAdvancingRef.current = false;
        };

        // Fetches the next question now (tried up to three times by itself).
        const fetchNow = () => {
          prefetchRef.current   = null;
          isFetchingRef.current = false;
          prefetchFailedRef.current = false;
          fetchOneAdaptive().then((q) => {
            if (!q) {
              // The topic has no more questions: the lesson ends here, with
              // the review of any misses first, as at its usual end.
              if (reviewQueueRef.current.length > 0) {
                setPhase('review_intro');
              } else {
                setPhase('complete');
              }
              return;
            }
            setQuestions((prev) => [...prev, q]);
            setQIndex(nextIdx);
            setPhase('answering');
          }).catch((err) => {
            if (isAbortError(err)) return; // the page closed
            logError('[practice] fetch adaptive question', err);
            // The question could not be fetched: offer Retry. Never "Lesson
            // Complete!", which is only for a lesson that really is finished.
            offerRetry();
          });
        };

        if (prefetchedIsValid) {
          prefetchRef.current   = null;
          isFetchingRef.current = false;
          setQuestions((prev) => [...prev, prefetched!]);
          setQIndex(nextIdx);
          setPhase('answering');
        } else if (inFlight) {
          setPhase('loading');
          inFlight.then(() => {
            if (gen !== fetchGenRef.current) return;
            const ready = prefetchRef.current;
            if (ready && !seenQuestionIdsRef.current.has(ready.id)) {
              prefetchRef.current = null;
              setQuestions((prev) => [...prev, ready]);
              setQIndex(nextIdx);
              setPhase('answering');
            } else if (prefetchFailedRef.current) {
              // It already used all its tries: straight to "try again".
              prefetchFailedRef.current = false;
              offerRetry();
            } else {
              fetchNow();
            }
          });
        } else {
          // Fetch now (loading state covers the gap)
          setPhase('loading');
          fetchNow();
        }
      }
    }
  }, [isReviewing, reviewIndex, qIndex, fetchOneAdaptive]);

  // ── Handle answer ──────────────────────────────────────────────────────────
  // `timedOut` is set when a speed drill ran out of time and no option was really chosen.
  function handleAnswer(key: AnswerKey, correct: boolean, timedOut?: boolean) {
    if (!currentQuestion) return;
    // The second go: handled apart, and never sent to the server.
    if (phase === 'result') {
      if (retry === 'open') handleRetryAnswer(key, correct);
      return;
    }
    setSelected(key);
    setLastCorrect(correct);
    setPhase('result');
    // After a first miss the answer stays hidden and the child gets one more go.
    setRetry(retryAfterFirstAnswer({
      correct,
      interactive: !!currentQuestion.interactionType,
      timedOut: timedOut === true,
    }));
    setRetryPick(null);

    // Move the topic ladder on straight away, so the strip keeps up with the child.
    if (ladder && !isReviewing) {
      const moved = ladderAfterAnswer(ladder, correct);
      preAnswerLadderRef.current = ladder;
      answeredLadderRef.current = moved;
      setLadder(moved);
    }

    const newStreak   = correct ? streak + 1 : 0;

    // The lesson's XP total is what the server credits (after the daily cap),
    // added when each answer's reply arrives: see submitAttempt below.
    setStreak(newStreak);

    // Feedback message
    const CORRECT_MSGS = ['Great job! ⭐', 'You got it! 🎯', 'Excellent! 🧠', 'Well done! 🌟', 'Awesome! 🎉'];
    let msg = correct
      ? CORRECT_MSGS[Math.floor(Math.random() * CORRECT_MSGS.length)]
      : "Not quite — let's think about this together! 💭";
    if (correct && newStreak === 3) msg = "You're on fire! 🔥";
    if (correct && newStreak === 5) msg = 'Unstoppable! ⚡';
    if (correct && newStreak === 10) msg = 'Maths wizard! 🧙';
    setFeedback(msg);

    // Sounds + mini confetti
    if (correct) {
      if (newStreak === 3 || newStreak === 5) playStreak();
      else playCorrect();
      setShowMiniConfetti(true);
    } else {
      playWrong();
      // Auto-show hint level 1 after a wrong answer (keeping any further hints
      // the child already opened in the working space)
      setHintLevel((l) => Math.max(l, 1));
      // Feature 1: fire Socratic stuck-coach on the 2nd+ wrong attempt.
      const prevWrong = wrongCountByQuestionRef.current.get(currentQuestion.id) ?? 0;
      const nextWrong = prevWrong + 1;
      wrongCountByQuestionRef.current.set(currentQuestion.id, nextWrong);
      setShowCoach(nextWrong >= 2);
    }

    // Queue wrong answer for review (main lesson only)
    if (!correct && !isReviewing) {
      const updated = [...reviewQueueRef.current, currentQuestion];
      reviewQueueRef.current = updated;
      setReviewQueue(updated);
    }

    // Track result
    const result: QuestionResult = {
      questionId:     currentQuestion.id,
      questionText:   currentQuestion.questionText,
      wasCorrect:     correct,
      selectedAnswer: key,
      correctAnswer:  currentQuestion.correctAnswer,
    };
    if (isReviewing) setReviewResults((prev) => [...prev, result]);
    else             setResults((prev) => [...prev, result]);

    // Compute misconception text for the chosen wrong answer
    const misconceptionKey  = `misconception${key}` as keyof Question;
    const misconceptionType = !correct ? ((currentQuestion[misconceptionKey] as string) || null) : null;

    // The tutor reacts in one short line. It is told the outcome; it never decides it.
    if (correct) {
      missesInARowRef.current = 0;
      tutorReact({
        kind: 'correct',
        streak: newStreak,
        usedHint: hintUsed || hintLevel > 0,
        secondsTaken: secondsOnQuestion(),
      });
    } else {
      missesInARowRef.current += 1;
      // No option was really chosen when the time ran out, or on a tap, drag or build question.
      const reallyChose = !timedOut && !currentQuestion.interactionType;
      tutorReact({
        kind: 'miss',
        chosenText: reallyChose ? optionText(currentQuestion, key) : '',
        // Through the gate as an open question: the line is said at the miss, before the answer shows.
        misconception: reallyChose ? optionNote(currentQuestion, key, false) || undefined : undefined,
        missesInARow: missesInARowRef.current,
      });
    }

    // Record attempt (offline-aware); show XP float only when server confirms XP was awarded.
    // Sent before the next question is asked for below, so the save gate holds it.
    setAnswerXp(null);
    if (studentId) {
      submitAttempt(
        {
          questionId: currentQuestion.id,
          topicId,
          selected: key,
          isCorrect: correct,
          hintUsed: hintLevel,
          misconceptionType,
          timeTakenMs: msOnQuestion(),
          // Time ran out: nothing was built or tapped for this question.
          ...(!timedOut && currentQuestion.interactionType && interactiveAnswerRef.current
            ? { interactiveAnswer: interactiveAnswerRef.current }
            : {}),
        },
        (awarded) => {
          if (awarded > 0) {
            setXp((x) => x + awarded);
            setAnswerXp(awarded);
            setShowXpFloat(true);
            setTimeout(() => setShowXpFloat(false), 1500);
          }
        },
      );
    }

    // Track session question count (for trial gate)
    sessionQuestionsAnsweredRef.current += 1;
    setSessionQuestionsAnswered(sessionQuestionsAnsweredRef.current);

    // Analytics
    track('question_answered', { topicId, correct });

    // Pre-fetch next adaptive question during the result display window, so
    // advance() finds it ready and shows no loading gap. It is asked for once
    // the answer above has been saved (the save gate, in fetchOneAdaptive): the
    // server chooses from the recorded answers. Moving on before then waits for
    // this same fetch (the loading screen covers the gap).
    if (!isReviewing && qIndex + 1 < LESSON_SIZE) {
      prefetchNext();
    }
    // No moving on by itself: the child presses "Next" when ready, so the
    // lesson ("See it move") can be reached after a right answer too.
  }

  // The second go after a first miss. For learning only: nothing is sent to
  // /api/attempts, no XP is earned and mastery does not change. (The first
  // answer has already been recorded.) Either way the answer is then shown.
  function handleRetryAnswer(key: AnswerKey, correct: boolean) {
    if (!currentQuestion || retry !== 'open') return;
    // The option chosen first is not offered again.
    if (key === selected) return;
    setRetryPick(key);
    setRetry(correct ? 'right' : 'missed');
    // Sparky's "try once more" line has had its answer: it does not stay up beside
    // the result. A right second go (made with the first hint showing) gets a line
    // of its own; otherwise the bubble goes back to its quiet standing line.
    clearTutorLine();
    if (correct) {
      tutorReact({ kind: 'correct', streak: 0, usedHint: true, secondsTaken: secondsOnQuestion() });
      playCorrect();
      setShowMiniConfetti(true);
    }
  }

  // "Show me": the child would rather see the answer than try again.
  function handleShowMe() {
    if (retry !== 'open') return;
    setRetry('skipped');
    clearTutorLine();
  }

  /** Sparky stops and his bubble goes back to its standing line. */
  function clearTutorLine() {
    tutorRef.current.stop();
    setTutorCaption('');
  }

  function handleGotIt() {
    advance();
  }

  // The topic has no more questions: the lesson ends here, with the review of
  // any misses first, as at its usual end.
  function finishMainLesson() {
    if (reviewQueueRef.current.length > 0) {
      setPhase('review_intro');
    } else {
      setPhase('complete');
    }
  }

  /** Whole seconds since the question on screen appeared. */
  function secondsOnQuestion(): number {
    if (!questionShownAtRef.current) return 0;
    return Math.max(0, Math.round((Date.now() - questionShownAtRef.current) / 1000));
  }

  /**
   * Milliseconds the question on screen has been open, leaving out time the
   * page was hidden, kept within 0 to 10 minutes. 0 means "not known" (the
   * engine leaves such attempts out of the speed figure).
   */
  function msOnQuestion(): number {
    if (!questionShownAtRef.current) return 0;
    const now = Date.now();
    const hidden = hiddenMsRef.current + (hiddenSinceRef.current ? now - hiddenSinceRef.current : 0);
    const ms = Math.round(now - questionShownAtRef.current - hidden);
    return Math.min(600_000, Math.max(0, ms));
  }

  // A hint is opened (main question / bonus question): the same state as before, and the tutor says a line.
  function openHint(n: number) {
    setHintLevel(n);
    setHintUsed(true);
    tutorReact({ kind: 'hint', level: n });
  }

  function openBonusHint(n: number) {
    setBonusHintLevel(n);
    setBonusHintUsed(true);
    tutorReact({ kind: 'hint', level: n });
  }

  // "Explain it to me" taken before answering. The lesson shows the whole
  // solution, so it counts like "show me how": the hint is marked as used at
  // the highest level. Nothing else changes
  // in what is sent to the server. The tutor says nothing: the lesson is about to talk.
  function tookLessonBeforeAnswer() {
    setHintLevel(3);
    setHintUsed(true);
  }

  function tookBonusLessonBeforeAnswer() {
    setBonusHintLevel(3);
    setBonusHintUsed(true);
  }

  // ── Bonus "Repeat Similar" system ─────────────────────────────────────────

  function requestBonus(originQuestion: Question, wasOriginCorrect: boolean) {
    const originCount = bonusCountByOriginRef.current.get(originQuestion.id) ?? 0;
    if (originCount >= MAX_BONUS_PER_ORIGIN) return;
    if (bonusServedRef.current >= MAX_BONUS_PER_LESSON) return;

    bonusOriginRef.current       = originQuestion;
    bonusOriginCorrectRef.current = wasOriginCorrect;
    setBonusMode('searching');
    track('similar_question_requested', { topicId, questionId: originQuestion.id });

    const excludeParam = Array.from(seenQuestionIdsRef.current).join(',');
    // Tried again by itself when slow or failing (a read only, safe to repeat);
    // if every try fails, the kind "no similar one right now" line shows.
    fetchWithRetry(
      `/api/questions/similar` +
      `?questionId=${originQuestion.id}` +
      `&subTopic=${encodeURIComponent(originQuestion.subTopic)}` +
      `&topicId=${originQuestion.topicId}` +
      `&difficulty=${originQuestion.difficulty}` +
      `&wasCorrect=${wasOriginCorrect}` +
      levelEncoded +
      `&exclude=${excludeParam}`,
      {},
      { signal: pageAbortRef.current?.signal },
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((q: Question | null) => {
        if (!q) {
          setBonusMode('unavailable');
          track('similar_question_unavailable', {
            topicId, questionId: originQuestion.id, subTopic: originQuestion.subTopic,
          });
          return;
        }
        seenQuestionIdsRef.current.add(q.id);
        setBonusQuestion(q);
        setBonusSelected(null);
        setBonusCorrect(false);
        setBonusFeedback('');
        setBonusHintLevel(0);
        setBonusHintUsed(false);
        setBonusMode('answering');
        bonusServedRef.current += 1;
        bonusCountByOriginRef.current.set(
          originQuestion.id,
          (bonusCountByOriginRef.current.get(originQuestion.id) ?? 0) + 1,
        );
        track('similar_question_served', {
          topicId, originalId: originQuestion.id, bonusId: q.id,
        });
      })
      .catch((err) => {
        if (isAbortError(err)) return; // the page closed
        logError('[practice] fetch similar question', err);
        setBonusMode('unavailable');
      });
  }

  function handleBonusAnswer(key: AnswerKey) {
    if (!bonusQuestion) return;
    const correct   = key === bonusQuestion.correctAnswer;
    const newStreak = correct ? streak + 1 : 0;

    setBonusSelected(key);
    setBonusCorrect(correct);
    setBonusMode('result');
    setStreak(newStreak);

    const CORRECT_MSGS = ['Great job! ⭐', 'You got it! 🎯', 'Excellent! 🧠', 'Well done! 🌟', 'Awesome! 🎉'];
    let msg = correct
      ? CORRECT_MSGS[Math.floor(Math.random() * CORRECT_MSGS.length)]
      : "Not quite — let's think about this together! 💭";
    if (correct && newStreak === 3) msg = "You're on fire! 🔥";
    if (correct && newStreak === 5) msg = 'Unstoppable! ⚡';
    setBonusFeedback(msg);

    if (correct) playCorrect(); else { playWrong(); setBonusHintLevel((l) => Math.max(l, 1)); }

    // The tutor reacts in one short line, as on a main question.
    if (correct) {
      missesInARowRef.current = 0;
      tutorReact({
        kind: 'correct',
        streak: newStreak,
        usedHint: bonusHintUsed || bonusHintLevel > 0,
        secondsTaken: secondsOnQuestion(),
      });
    } else {
      missesInARowRef.current += 1;
      tutorReact({
        kind: 'miss',
        chosenText: optionText(bonusQuestion, key),
        // Through the gate as an open question: the line is said at the miss.
        misconception: optionNote(bonusQuestion, key, false) || undefined,
        missesInARow: missesInARowRef.current,
      });
    }

    // Track bonus questions toward trial count
    sessionQuestionsAnsweredRef.current += 1;
    setSessionQuestionsAnswered(sessionQuestionsAnsweredRef.current);

    if (studentId) {
      submitAttempt({
        questionId:      bonusQuestion.id,
        topicId,
        selected:        key,
        isCorrect:       correct,
        hintUsed:        bonusHintLevel,
        timeTakenMs:     msOnQuestion(),
        isBonusQuestion: true,
        parentQuestionId: bonusOriginRef.current?.id ?? null,
      }, (awarded) => { if (awarded > 0) setXp((x) => x + awarded); });
    }
  }

  function handleBonusGotIt() {
    setBonusMode('off');
    setBonusQuestion(null);
    setBonusSelected(null);
    bonusOriginRef.current = null;
    advance();
  }

  function handleBonusOneMore() {
    if (!bonusOriginRef.current) return;
    const originId    = bonusOriginRef.current.id;
    const originCount = bonusCountByOriginRef.current.get(originId) ?? 0;
    if (originCount >= MAX_BONUS_PER_ORIGIN || bonusServedRef.current >= MAX_BONUS_PER_LESSON) {
      handleBonusGotIt();
      return;
    }
    requestBonus(bonusOriginRef.current, bonusOriginCorrectRef.current);
  }

  // ── Reset / retry ──────────────────────────────────────────────────────────
  function resetLesson() {
    setQIndex(0);
    setXp(0);
    setXpCapped(false);
    setChapterAllSeen(false);
    setLevelRunOut(false);
    setStreak(0);
    setSelected(null);
    setLastCorrect(false);
    setRetry('none');
    setRetryPick(null);
    setHintLevel(0);
    setHintUsed(false);
    setResults([]);
    setReviewResults([]);
    reviewQueueRef.current = [];
    setReviewQueue([]);
    setReviewIndex(0);
    setInReview(false);
    setShowWalkthrough(false);
    setWalkthroughClosed(false);
    setSparkyToast(false);
    setBonusMode('off');
    setBonusQuestion(null);
    setBonusSelected(null);
    bonusServedRef.current = 0;
    bonusCountByOriginRef.current.clear();
    bonusOriginRef.current = null;
    setLinked('off');
    setSpeedTimedOut(false);
    setSpeedRemaining(SPEED_DRILL_MS);
    if (speedTimerRef.current) { clearInterval(speedTimerRef.current); speedTimerRef.current = null; }
    sessionSavedRef.current = false;
    // A fetch still running for the old lesson is ignored when it lands.
    fetchGenRef.current     += 1;
    prefetchPromiseRef.current = null;
    prefetchFailedRef.current  = false;
    prefetchRef.current      = null;
    isFetchingRef.current    = false;
    isAdvancingRef.current   = false;
    seenQuestionIdsRef.current = new Set();
    missesInARowRef.current = 0;

    retryRestartsRef.current = false;
    setFetchRetry(false);
    setPhase('loading');
    fetchOneAdaptive().then((q) => {
      // Nothing left to practise here: the friendly "no questions" screen, with a way out.
      if (!q) { setLoadFailed(false); setPhase('error'); return; }
      setQuestions([q]);
      setPhase('answering');
      // As at the start: fetched ahead only with a picked level.
      if (!waitsForSave) prefetchNext();
    }).catch((err) => {
      if (isAbortError(err)) return; // the page closed
      // The first question of the new lesson could not be fetched, even after
      // its tries: offer Retry (which starts the lesson again).
      logError('[practice] restart lesson', err);
      retryRestartsRef.current = true;
      setFetchRetry(true);
    });
  }

  // "Pick a level": start practice again at another level (null is Mixed), keeping the
  // topic and any chapter. A full page load, so the lesson starts cleanly with the new
  // level in its address; the choice is remembered for this child on this device.
  function practiseAtLevel(offer: LevelOffer) {
    rememberLevelChoice(offer.level);
    window.location.assign(practiceHrefWithLevel(`${window.location.pathname}${window.location.search}`, offer.level));
  }

  // The level control in the top bar: the same change, made mid-session. Picking the
  // level already in use does nothing.
  function pickLevelInSession(next: PracticeLevel | null) {
    if (next === level) return;
    practiseAtLevel({ level: next, label: '' });
  }

  // ── Full-screen phases ─────────────────────────────────────────────────────

  if (phase === 'error') {
    // Either the lesson did not load, or this topic has nothing to practise yet, or
    // (with a picked level) that level has no new questions left.
    if (loadFailed) return <LoadTroubleScreen onTryAgain={() => window.location.reload()} />;
    if (level && levelRunOut) {
      return <LevelRunOutScreen levelName={LEVEL_LABEL[level]} offers={levelOffers(level, levelCounts)} onPick={practiseAtLevel} />;
    }
    return <NoQuestionsScreen />;
  }

  if (phase === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-paper gap-4 px-6">
        {fetchRetry ? (
          <>
            <Sparky mood="encouraging" size={100} />
            <p className="text-body text-ink font-bold text-center">
              The next question didn&apos;t load. Check your internet, then let&apos;s try again.
            </p>
            <div className="w-full max-w-sm space-y-3">
              <Button full onClick={() => {
                // A second tap while this one is fetching does nothing.
                if (retryInFlightRef.current) return;
                setFetchRetry(false);
                isAdvancingRef.current = false;
                // The lesson was being started again: do that again, from the top.
                if (retryRestartsRef.current) { resetLesson(); return; }
                // A fresh start: the normal loading screen, and the full set of tries again.
                retryInFlightRef.current = true;
                const gen = fetchGenRef.current;
                fetchOneAdaptive().then((q) => {
                  if (gen !== fetchGenRef.current) return;
                  if (!q) { finishMainLesson(); return; }
                  setQuestions((prev) => [...prev, q]);
                  setQIndex((prev) => prev + 1);
                  setPhase('answering');
                }).catch((err) => {
                  if (isAbortError(err)) return; // the page closed
                  logError('[practice] retry fetch adaptive', err);
                  setFetchRetry(true);
                }).finally(() => { retryInFlightRef.current = false; });
              }}>
                Try again
              </Button>
              {/* The tab bar is hidden during a session, so this screen needs its own way out. */}
              <Button variant="secondary" full href="/practice">
                Back to practice
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="animate-sparky-bounce">
              <Sparky mood="thinking" size={100} />
            </div>
            <p className="text-body text-ink-muted font-semibold">Loading your lesson…</p>
            {/* After a few seconds: a calm line while the fetch keeps trying by itself. */}
            <p role="status" className="text-body text-ink-muted text-center">
              {slowLoading ? 'Still getting your next question…' : ''}
            </p>
          </>
        )}
      </div>
    );
  }

  if (phase === 'intro') {
    return (
      <LessonIntro
        topicName={focusNode ? focusNode.name : topicName}
        topic={focusNode ? focusNode.id : topicId}
        questionCount={LESSON_SIZE}
        onStart={() => setPhase('answering')}
        onConfidence={askConfidence ? (confidence) => {
          confidenceRef.current = confidence;
          try { localStorage.setItem(confidenceKey, new Date().toDateString()); } catch { /* storage unavailable */ }
          // If the second question was already picked (or is being picked) without
          // this, pick it again with the signal. Usually it is not fetched yet: it
          // is asked for after the first answer, and takes the signal then.
          if (confidence !== 'medium') {
            if (isFetchingRef.current) {
              discardPrefetchRef.current = true;   // the fetch in flight did not know this
            } else if (prefetchRef.current) {
              prefetchRef.current = null;
              prefetchNext();
            }
          }
        } : undefined}
      />
    );
  }

  if (phase === 'review_intro') {
    return (
      <ReviewIntroScreen
        count={reviewQueueRef.current.length}
        onStart={() => { setInReview(true); setPhase('reviewing'); }}
      />
    );
  }

  if (phase === 'complete') {
    // The one session-end screen: score, XP, best run, a kind line, what to do
    // next, then "Practise again" or "Back to Home".
    return (
      <D.SessionEnd
        results={results}
        totalXp={xp}
        xpCapped={xpCapped}
        topicName={focusNode ? focusNode.name : (topicName !== topicId ? topicName : undefined)}
        whatsNextSuggestions={whatsNextSuggestions}
        onPractiseAgain={resetLesson}
        topicId={focusNode ? focusNode.id : topicId}
        chapterName={chapter ? chapter.name : undefined}
        chapterAllSeen={chapter !== null && chapterAllSeen}
        anotherChapterHref={chapter && focusNode ? `/topic/${encodeURIComponent(focusNode.id)}#pick-a-chapter` : undefined}
        levelName={level ? LEVEL_LABEL[level] : undefined}
        levelRunOut={level !== null && levelRunOut}
        levelOffers={levelOffered ? levelOffers(level, levelCounts) : undefined}
        onPickLevel={levelOffered ? practiseAtLevel : undefined}
        level={level}
        shareData={studentId ? {
          studentId,
          studentName,
          topicName: focusNode ? focusNode.name : topicName,
          topicEmoji: focusNode ? focusNode.emoji : (TOPIC_EMOJI[topicId] ?? '📚'),
        } : undefined}
      />
    );
  }

  if (phase === 'usage_limit') {
    const tierLimit = usageInfo.limit;
    return (
      <WidePage className="min-h-screen flex flex-col items-center justify-center px-6 gap-6 pb-8">
        <div className="animate-sparky-bounce">
          <Sparky mood="encouraging" size={120} />
        </div>
        <div className="text-center space-y-3 max-w-[560px]">
          <h2 className="font-display text-heading text-ink inline-flex items-center gap-2">
            That&apos;s all for today! <Icon name="clock" size={28} tone="star" />
          </h2>
          <p className="text-body text-ink-muted font-semibold leading-relaxed">
            You&apos;ve practised for{' '}
            <span className="font-extrabold text-ink">{formatMinutes(usageInfo.used)}</span>
            {!isUnlimitedPlan(tierLimit) && tierLimit > 0 && (
              <> out of <span className="font-extrabold text-ink">{formatMinutes(tierLimit)}</span></>
            )}{' '}
            today. Come back tomorrow: every day you practise, you get stronger!
          </p>
          {!isUnlimitedPlan(tierLimit) && (
            <div className="bg-hint border-2 border-hint-ink/30 rounded-card px-4 py-3 text-left">
              <p className="text-caption text-hint-ink mb-1">Want more practice time?</p>
              <p className="text-label font-semibold text-hint-ink">A bigger plan gives you longer practice every day.</p>
            </div>
          )}
        </div>
        <div className="w-full max-w-sm space-y-3">
          {!isUnlimitedPlan(tierLimit) && (
            <Button full href="/pricing">
              See the plans
            </Button>
          )}
          <Button variant="secondary" full href="/home">
            Back to Home
          </Button>
        </div>
      </WidePage>
    );
  }

  if (phase === 'trial_limit') {
    const wasExhaustedAtBoot = (trialStatus?.lifetimeQuestions ?? 0) >= 10;
    const totalUsed = (trialStatus?.lifetimeQuestions ?? 0) + sessionQuestionsAnswered;
    return (
      <WidePage className="min-h-screen flex flex-col items-center justify-center px-6 gap-6 pb-8">
        <div className="animate-sparky-bounce">
          <Sparky mood="encouraging" size={120} />
        </div>
        <div className="text-center space-y-3 max-w-[560px]">
          <h2 className="font-display text-heading text-ink inline-flex items-center gap-2">
            {wasExhaustedAtBoot ? 'Come back tomorrow!' : 'Amazing start!'}
            <Icon name={wasExhaustedAtBoot ? 'clock' : 'sparkle'} size={28} tone="star" />
          </h2>
          <p className="text-body text-ink-muted font-semibold leading-relaxed">
            {wasExhaustedAtBoot
              ? "You've had today's free question. There is a new one for you tomorrow."
              : `You've answered ${totalUsed} questions, and that is all of your free trial. You still get one free question every day.`
            }
          </p>
          <div className="bg-hint border-2 border-hint-ink/30 rounded-card px-4 py-3 text-left">
            <p className="text-caption text-hint-ink mb-2">With a plan you get:</p>
            <ul className="space-y-1.5 text-label font-semibold text-hint-ink">
              {['Practice any time, every day', 'Hints and step-by-step solutions', 'Progress and badges', 'Full IPM mock tests'].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Icon name="check" size={20} tone="success" className="text-success" /> {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="w-full max-w-sm space-y-3">
          <Button full href="/pricing">
            See the plans
          </Button>
          {/* This button only leaves the screen, so it says so; the line above says when to come back. */}
          <Button variant="secondary" full href="/home">
            Back to Home
          </Button>
        </div>
      </WidePage>
    );
  }

  // ── Question screen (answering | result | reviewing) ──────────────────────

  if (!currentQuestion) return null;

  // The header names the topic being practised when one was chosen: the
  // ladder's topic, or the topic-tree node the `subTopic` parameter points at.
  // Otherwise it is the chapter or grade name, as before.
  const focusTitle = ladder ? ladder.topicLabel : focusNode ? focusNode.name : '';
  const barTitle = focusTitle || topicName;

  // Bonus helpers
  // Shown with the worked steps after a miss, so the note is gated as revealed.
  const bonusMisconText  = bonusQuestion ? optionNote(bonusQuestion, bonusSelected, true) : '';
  const bonusCorrectText = bonusQuestion ? bonusQuestion[`option${['A','B','C','D'].indexOf(bonusQuestion.correctAnswer) + 1}` as keyof Question] as string : '';
  const canOneMore = bonusOriginRef.current
    ? (bonusCountByOriginRef.current.get(bonusOriginRef.current.id) ?? 0) < MAX_BONUS_PER_ORIGIN &&
      bonusServedRef.current < MAX_BONUS_PER_LESSON
    : false;

  // The help ladder for the main question (components/practice/helpLadder.ts).
  // `retryOpen`: a first miss, the answer still hidden, one more go on offer.
  // `revealed`: the answer is on screen, with the result panel.
  const retryOpen = phase === 'result' && retry === 'open';
  const revealed  = phase === 'result' && retry !== 'open';
  const view = resultView(lastCorrect, retry, {
    lesson: teachAvailable,
    steps: hasSolutionSteps(currentQuestion),
  });
  const hasPictureSteps = !!(currentQuestion.visual && currentQuestion.visual.steps && currentQuestion.visual.steps.length > 0);

  // The second pane: the figure or working space, then the steps once answered.
  const mainFigure  = currentQuestion.visual && currentQuestion.visual.figure ? currentQuestion.visual.figure : null;
  const bonusFigure = bonusQuestion && bonusQuestion.visual && bonusQuestion.visual.figure ? bonusQuestion.visual.figure : null;

  // Sparky's last line (the tutor's reaction), in a speech bubble in the side
  // pane: beside the question from 1180px, under it on phones and tablets held
  // upright (practice.html). The line shows whether or not the voice is on.
  const sparkySays = <SparkySays mood={tutor.speaking ? 'happy' : 'thinking'} caption={tutorCaption} />;

  // The one voice control, in the header: it opens the sheet that holds
  // "Sparky talks" (the tutor's voice on or off), "Sound effects" (the answer
  // sounds, which the header's speaker icon used to switch) and the choice of voice.
  const voiceButton = (
    <VoiceSettingsButton
      tone="light"
      voiceOn={tutor.enabled}
      onVoiceOnChange={tutor.setEnabled}
      soundsOn={!muted}
      onSoundsOnChange={(on) => { if (on === muted) toggleMute(); }}
    />
  );

  // A run of right answers, shown small beside the progress.
  const streakMark = streak >= 3 && !isReviewing ? (
    <span className="flex-shrink-0 inline-flex items-center gap-1 whitespace-nowrap text-caption font-extrabold text-ink">
      <Icon name="streak" size={18} tone="star" /> {streak}<span className="sr-only"> right in a row</span>
    </span>
  ) : null;

  // "Where am I". On one topic: that topic's ladder, in a single row.
  // Otherwise: the session's track and which question this is. In the review
  // round: which review question.
  const progressStrip = isReviewing ? (
    <p className="min-w-0 truncate text-label font-extrabold text-ink inline-flex items-center gap-1.5">
      <Icon name="replay" size={20} tone="action" /> Review question {reviewIndex + 1} of {reviewQueue.length}
    </p>
  ) : ladder ? (
    <div className="min-w-0 flex items-center gap-3">
      <TopicLadder ladder={ladder} variant="compact" />
      {streakMark && <span className="hidden lg:inline-flex flex-shrink-0">{streakMark}</span>}
    </div>
  ) : (
    <div className="min-w-0">
      <LessonProgressBar compact total={LESSON_SIZE} currentIdx={qIndex} results={results} />
      <div className="mt-1 flex items-center gap-3">
        <p className="whitespace-nowrap text-caption font-extrabold text-ink-muted inline-flex items-center gap-1">
          {isSpeedMode && <Icon name="clock" size={16} tone="none" />}
          Question {qIndex + 1} of {LESSON_SIZE}
        </p>
        {streakMark}
      </div>
    </div>
  );

  // The topic's sticker in the header (tablet and laptop): the one topic being
  // practised when the link named one, otherwise the chapter or grade.
  const stickerTopic = focusNode ? focusNode.id : topicId;
  const subTitle = focusTitle && topicName && topicName !== topicId && topicName !== focusTitle ? topicName : '';

  // Where the session stands, for the parts that draw it (the Adventure trail and story
  // chips). Worked out from this screen's own state; nothing new is stored or sent.
  const quest: QuestInfo = {
    results: results.map((r) => r.wasCorrect),
    index: qIndex,
    total: LESSON_SIZE,
    answered: phase === 'result',
    settled: revealed,
    firstRight: phase === 'result' && lastCorrect,
    firstPick: phase === 'result' ? selected : null,
    reviewing: isReviewing,
    review: isReviewing ? { index: reviewIndex, total: reviewQueue.length } : undefined,
    challenge: currentQuestion.difficulty === 'Hard',
    level,
    chapterName: chapter ? chapter.name : undefined,
    topic: stickerTopic,
    childInitial: studentName.slice(0, 1),
    xp,
    onLadder: ladder !== null,
  };

  // The top of a question screen: back, where the child is, the progress (with the
  // level control and Ask Sparky at its end), XP and voice.
  const header = (
    <D.SessionTop
      bar={{
        onBack: () => router.push('/practice'),
        topic: stickerTopic,
        title: barTitle,
        subtitle: subTitle,
        chapterName: chapter ? chapter.name : undefined,
        levelName: level ? LEVEL_LABEL[level] : undefined,
        level,
        onPickLevel: levelOffered ? pickLevelInSession : undefined,
        levelCounts,
        progress: progressStrip,
        help: <AskSparkyButton compact="lap" />,
      }}
      xp={xp}
      voice={voiceButton}
      quest={quest}
    />
  );

  return (
    // The question screen leaves the shell's 560px column (WidePage) for the
    // practice stage: the question card on the stage, the help pane below it on
    // phones and tablets held upright and beside it from 1180px, the moving-on
    // buttons in an ActionBar (fixed at the bottom on a phone, under the stage
    // from `tab`). No entry animation here: a page-level container must never
    // start invisible.
    <WidePage className="px-4 pt-4 pb-[calc(24px_+_var(--shell-bottom,0px))] tab:px-0 tab:pt-7 tab:pb-10">
      <div className="mx-auto w-full max-w-[1320px]">
      {/* Mini confetti — per correct answer */}
      {showMiniConfetti && <D.Cheer onDone={() => setShowMiniConfetti(false)} quest={quest} />}

      {/* XP Float */}
      {showXpFloat && answerXp !== null && <D.XpGain amount={answerXp} quest={quest} />}

      {header}

      {/* ── Offline note ── */}
      {!isOnline && (
        <p className="mb-4 rounded-tile border-2 border-dashed border-hint-ink/50 bg-hint px-4 py-2.5 text-label font-bold text-hint-ink">
          You&apos;re offline. Your answers are kept safe and sent when you&apos;re back online. New questions need the internet.
        </p>
      )}

      {/* Speed drill timer bar */}
      {isSpeedMode && phase === 'answering' && (
        <div className="h-3 ui-meter relative mb-4">
          <div
            className={`h-full transition-[width] duration-200 ${
              speedRemaining > 60_000 ? 'bg-action' :
              speedRemaining > 30_000 ? 'bg-star' : 'bg-hint-ink'
            }`}
            style={{ width: `${(speedRemaining / SPEED_DRILL_MS) * 100}%` }}
          />
        </div>
      )}

      {/* ── Trial note ── */}
      {trialStatus && !trialStatus.isSubscribed && (() => {
        const lifetimeNow = trialStatus.lifetimeQuestions + sessionQuestionsAnswered;
        const questionsLeft = Math.max(0, 10 - lifetimeNow);
        if (trialStatus.lifetimeQuestions >= 10) {
          return (
            <div className="mb-4 rounded-tile border-outline border-line bg-card shadow-card px-4 py-2 text-label font-bold text-ink flex flex-wrap items-center justify-center gap-x-2">
              <Icon name="star" size={20} tone="star" /> Your free daily question — <button onClick={() => router.push('/pricing')} className="underline min-h-[48px]">Upgrade for unlimited</button>
            </div>
          );
        }
        if (questionsLeft <= 3 && questionsLeft > 0) {
          return (
            <div className="mb-4 rounded-tile border-2 border-dashed border-hint-ink/50 bg-hint px-4 py-2 text-label font-bold text-hint-ink flex flex-wrap items-center justify-center gap-x-2">
              <Icon name="clock" size={20} tone="hint" /> {questionsLeft} free question{questionsLeft > 1 ? 's' : ''} left — <button onClick={() => router.push('/pricing')} className="underline min-h-[48px]">Upgrade to continue</button>
            </div>
          );
        }
        return null;
      })()}

      <Stage
        className={PRACTICE_STAGE_CLS}
        stage={
          <div className="grid gap-4">
            {/* After the lesson from a `teach` link: a similar question is offered first.
                The explained question stays below for a child who would rather answer it. */}
            {linked === 'after' && phase === 'answering' && (
              <div className="bg-hint border-outline border-line-strong shadow-card rounded-card p-4 grid gap-3" role="group" aria-label="Your turn">
                <p className="text-body font-extrabold text-ink leading-snug inline-flex items-center gap-2">
                  <Icon name="star" size={22} tone="star" /> Now it&apos;s your turn!
                </p>
                <p className="text-label font-semibold text-ink leading-relaxed">
                  Try a question just like the one Sparky explained, or have a go at this one below.
                </p>
                <Button full iconEnd="arrow-right" onClick={() => requestBonus(currentQuestion, false)} disabled={bonusMode !== 'off'}>
                  Try one like it
                </Button>
                <div className="flex flex-col tab:flex-row gap-2">
                  <Button variant="secondary" icon="play" className="flex-1" onClick={() => setLinked('lesson')}>
                    Watch it again
                  </Button>
                  <Button variant="secondary" iconEnd="arrow-right" className="flex-1" onClick={handleGotIt}>
                    Next question
                  </Button>
                </div>
              </div>
            )}

            {/* The question, its options and what happens after an answer share one card.
                Its topic chip is left out when the header already names that topic.
                Below 1180px the question's figure sits between the question and the
                options; from 1180px it is in the working pane beside the stage. */}
            {/* During the second go the option chosen first is marked gently and the
                others stay open; the answer is not shown until that go is over. */}
            <D.Board quest={quest}>
            <QuestionCard
              stage
              question={currentQuestion}
              answered={revealed}
              selected={retryPick ?? selected}
              markedKey={retryOpen && selected ? selected : undefined}
              hideTopicChip={focusTitle !== ''}
              optionsAs={D.AnswerOptions}
              chipsAs={D.QuestionChips}
              onAnswer={handleAnswer}
              onInteractiveAnswer={(answer) => { interactiveAnswerRef.current = answer; }}
              figureSlot={mainFigure || retryOpen ? (
                <>
                  {mainFigure && (
                    <div className="min-[1180px]:hidden bg-card border-2 border-line rounded-card p-3">
                      <FigureView spec={mainFigure} />
                    </div>
                  )}
                  {/* First miss: a kind line, the first hint, and one more go. No answer yet. */}
                  {retryOpen && (
                    <div ref={retryNudgeRef} className="scroll-mt-4">
                      <D.RetryMoment
                        question={currentQuestion}
                        line={view.line}
                        firstPick={selected}
                        onShowMe={handleShowMe}
                      />
                    </div>
                  )}
                </>
              ) : undefined}
              footerSlot={
                (phase !== 'result' && currentQuestion.hint1 && hintLevel > 0) || revealed ? (
                  <>
                    {/* A hint before answering, in plain sight on a phone (from `tab` the
                        working pane shows it). Only the first, strategy hint: the later ones
                        work the question through, so they wait until after an answer. */}
                    {phase !== 'result' && currentQuestion.hint1 && hintLevel > 0 && (
                      <div className="tab:hidden">
                        <HintNote text={currentQuestion.hint1} />
                      </div>
                    )}
                    {/* The answer and what it means, in the card under the options. */}
                    {revealed && (
                      <div ref={resultSheetRef} className="scroll-mb-28 tab:scroll-mb-6">
                        <D.ResultMoment
                          view={view}
                          question={currentQuestion}
                          firstPick={selected}
                          praise={feedback}
                          streak={streak}
                          xpEarned={answerXp ?? 0}
                          onPictureSteps={hasPictureSteps ? () => setShowSteps(true) : undefined}
                          onWatchSolution={() => setShowWalkthrough(true)}
                          onTrySimilar={() => requestBonus(currentQuestion, lastCorrect)}
                          canTrySimilar={bonusMode === 'off'}
                          onAskSparky={() => requestOpenSparky()}
                          hintLevel={hintLevel}
                          onHintLevelUp={openHint}
                          showCoach={showCoach}
                        />
                      </div>
                    )}
                  </>
                ) : undefined
              }
            />
            </D.Board>
          </div>
        }
        footer={
          <ActionBar aria-label="Question actions">
            {revealed ? (
              <ResultActions view={view} onNext={handleGotIt} onLesson={() => setShowTeach(true)} />
            ) : (
              // Phones: a hint and the working space, before answering. From `tab`
              // both are in the working pane.
              <D.AnswerTools
                showHint={phase !== 'result' && !!currentQuestion.hint1 && hintLevel === 0}
                onHint={() => openHint(1)}
                onWork={() => setShowWork(true)}
                askSparky={<AskSparkyButton compact />}
                quest={quest}
              />
            )}
          </ActionBar>
        }
        side={
          <SidePane
            stick={revealed}
            sparky={
              // Sparky's line, and the chat (the floating Sparky button is hidden during a session).
              <D.Companion
                mood={tutor.speaking ? 'happy' : 'thinking'}
                caption={tutorCaption}
                onAskSparky={() => requestOpenSparky()}
                quest={quest}
              />
            }
            pane={
              // ── Working pane (from `tab`) ──
              // `active` goes false while a bonus question, the walkthrough or the lesson sheet covers it, so a lesson here stops.
              // Once answered it stays in view beside the long result from 1180px.
              <WorkPaneDock stick={revealed} wide={paneLessons > 0}>
                <WorkPane
                  key={currentQuestion.id}
                  question={currentQuestion}
                  stage={revealed ? 'answered' : 'answering'}
                  mode="practice"
                  hintLevel={hintLevel}
                  onHintLevelUp={openHint}
                  onLessonBeforeAnswer={tookLessonBeforeAnswer}
                  onLessonChange={onPaneLesson}
                  active={bonusMode === 'off' && !showWalkthrough && !showTeach}
                />
              </WorkPaneDock>
            }
          />
        }
      />
      </div>

      {/* ── Animated Walkthrough overlay ── */}
      {showWalkthrough && (
        <AnimatedWalkthrough
          question={currentQuestion}
          studentAnswer={selected}
          onClose={() => {
            setShowWalkthrough(false);
            setWalkthroughClosed(true);
          }}
          onSimilar={() => requestBonus(currentQuestion, lastCorrect)}
        />
      )}

      {/* ── Bonus "Repeat Similar" overlay ─────────────────────────────────── */}
      {bonusMode !== 'off' && (
        // A full screen over the lesson, beside the rail: the same stage as the
        // lesson, scrolling as one page. No entry animation: a full-screen
        // container must never start invisible.
        <div className="fixed inset-0 left-[var(--shell-left,0px)] bg-paper z-[80] overflow-y-auto">
          <div className="mx-auto w-full max-w-[1320px] px-4 pt-4 pb-6 tab:pl-14 tab:pr-7 tab:pt-7 tab:pb-10 min-h-full flex flex-col">
          {/* Header: back to the lesson, the topic, the voice button */}
          <div className="flex items-center gap-3 mb-4 tab:mb-5">
            <Button variant="secondary" icon="back" onClick={handleBonusGotIt}>
              Back
            </Button>
            <p className="flex-1 min-w-0 font-display text-title text-ink leading-tight truncate" title={barTitle}>{barTitle}</p>
            {voiceButton}
          </div>

          {/* The one bonus marker. It sits where the ladder or "Question 3 of 10" sits in the lesson. */}
          {(bonusMode === 'answering' || bonusMode === 'result') && bonusQuestion && (
            <p className="mb-4 self-start inline-flex items-center gap-2 rounded-full border-2 border-dashed border-hint-ink/50 bg-hint px-3 py-1.5 text-label font-extrabold text-hint-ink">
              <Icon name="star" size={20} tone="star" />
              Bonus question — same idea, new numbers
            </p>
          )}

          {/* Searching */}
          {bonusMode === 'searching' && (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 py-12">
              <div className="animate-sparky-bounce">
                <Sparky mood="thinking" size={80} />
              </div>
              <p className="text-body text-ink-muted font-semibold text-center">Finding a similar question…</p>
            </div>
          )}

          {/* Unavailable */}
          {bonusMode === 'unavailable' && (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 py-12">
              <Sparky mood="kind" size={80} />
              <p className="text-ink font-bold text-center text-title leading-snug">
                You&apos;ve practised all the ones like it!<br />Let&apos;s keep going.
              </p>
              <Button variant="good" iconEnd="arrow-right" onClick={handleBonusGotIt}>
                Next question
              </Button>
            </div>
          )}

          {/* Bonus question: the same stage as the lesson. */}
          {(bonusMode === 'answering' || bonusMode === 'result') && bonusQuestion && (
            <Stage
              className={PRACTICE_STAGE_CLS}
              stage={
                <QuestionCard
                  stage
                  question={bonusQuestion}
                  answered={bonusMode === 'result'}
                  selected={bonusSelected}
                  hideTopicChip={focusTitle !== ''}
                  onAnswer={(key) => handleBonusAnswer(key)}
                  figureSlot={bonusFigure ? (
                    <div className="min-[1180px]:hidden bg-card border-2 border-line rounded-card p-3">
                      <FigureView spec={bonusFigure} />
                    </div>
                  ) : undefined}
                  footerSlot={
                    (bonusMode === 'answering' && bonusQuestion.hint1 && bonusHintLevel > 0) || bonusMode === 'result' ? (
                      <>
                        {/* A hint in plain sight before answering (phones) */}
                        {bonusMode === 'answering' && bonusQuestion.hint1 && bonusHintLevel > 0 && (
                          <div className="tab:hidden">
                            <HintNote text={bonusQuestion.hint1} />
                          </div>
                        )}

                        {bonusMode === 'result' && (
                          <div
                            className={`rounded-card border-outline p-4 tab:p-5 grid gap-3 animate-card-pop ${
                              bonusCorrect ? 'bg-success-soft border-success/40' : 'bg-retry-soft border-retry/40'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className="flex-shrink-0" aria-hidden="true">
                                <Sparky mood={bonusCorrect ? 'cheering' : 'kind'} size={52} />
                              </div>
                              <p className={`flex-1 min-w-0 font-display text-title tab:text-heading leading-tight ${bonusCorrect ? 'text-[color:var(--practice-line-good)]' : 'text-[color:var(--practice-line-retry)]'}`}>
                                {bonusFeedback}
                              </p>
                            </div>
                            {bonusCorrect && (
                              <p className="text-ink text-label font-bold inline-flex items-center gap-1.5">
                                <Icon name="check" size={20} tone="success" /> {bonusQuestion.correctAnswer}: {bonusCorrectText}
                              </p>
                            )}

                            {/* Not quite: the common mistake, the hints and the solution */}
                            {!bonusCorrect && (
                              <>
                                {bonusMisconText && (
                                  <div className="bg-card border-outline border-line border-l-[6px] border-l-action shadow-card rounded-tile px-3.5 py-3">
                                    <p className="text-label font-extrabold text-ink mb-1 inline-flex items-center gap-2">
                                      <Icon name="lightbulb" size={20} tone="action" /> Common mistake
                                    </p>
                                    <p className="text-body text-ink font-semibold leading-snug">{bonusMisconText}</p>
                                  </div>
                                )}
                                <HintSystem
                                  hint1={bonusQuestion.hint1}
                                  hint2={bonusQuestion.hint2}
                                  hint3={bonusQuestion.hint3}
                                  level={bonusHintLevel}
                                  onLevelUp={openBonusHint}
                                  spoken={bonusQuestion.speech ? bonusQuestion.speech.hints : undefined}
                                />
                                {shownSteps(bonusQuestion.stepByStep).length > 0
                                  ? <StepByStep steps={shownSteps(bonusQuestion.stepByStep)} />
                                  : <NoSolutionNote hasLesson={teachAvailable} />}
                              </>
                            )}

                            {teachAvailable && (
                              <Button full icon="play" className="tab:hidden" onClick={() => setShowTeach(true)}>
                                {LESSON_LABEL}
                              </Button>
                            )}
                            {hasSolutionSteps(bonusQuestion) && (
                              <Button variant="secondary" full icon="book" className="tab:hidden" onClick={() => setShowSteps(true)}>
                                See the steps
                              </Button>
                            )}
                            {!bonusCorrect && canOneMore && (
                              <Button variant="secondary" full icon="replay" onClick={handleBonusOneMore}>
                                One more?
                              </Button>
                            )}
                          </div>
                        )}
                      </>
                    ) : undefined
                  }
                />
              }
              footer={
                <ActionBar aria-label="Bonus question actions">
                  {bonusMode === 'result' ? (
                    <Button
                      variant={bonusCorrect ? 'good' : 'primary'}
                      iconEnd="arrow-right"
                      className="flex-1 tab:flex-none tab:min-w-[220px]"
                      onClick={handleBonusGotIt}
                    >
                      Back to the lesson
                    </Button>
                  ) : (
                    <>
                      {bonusQuestion.hint1 && bonusHintLevel === 0 && (
                        <Button variant="reward" icon="hint" className="flex-none w-14 px-0 tab:hidden" onClick={() => openBonusHint(1)}>
                          <span className="sr-only">Need a hint?</span>
                        </Button>
                      )}
                      <Button variant="secondary" icon="pencil-pad" className="flex-1 tab:hidden" onClick={() => setShowWork(true)}>
                        Working space
                      </Button>
                    </>
                  )}
                </ActionBar>
              }
              side={
                <SidePane
                  stick={bonusMode === 'result'}
                  sparky={sparkySays}
                  pane={
                    // Working pane for the bonus question (from `tab`): once answered it
                    // stays in view beside the result from 1180px.
                    <WorkPaneDock stick={bonusMode === 'result'} wide={paneLessons > 0}>
                      <WorkPane
                        key={bonusQuestion.id}
                        question={bonusQuestion}
                        stage={bonusMode === 'result' ? 'answered' : 'answering'}
                        mode="practice"
                        hintLevel={bonusHintLevel}
                        onHintLevelUp={openBonusHint}
                        onLessonBeforeAnswer={tookBonusLessonBeforeAnswer}
                        onLessonChange={onPaneLesson}
                      />
                    </WorkPaneDock>
                  }
                />
              }
            />
          )}
          </div>
        </div>
      )}

      {/* ── Working space sheet (phones, before answering) ──
          Kept mounted while closed so pencil-pad working is still there when it opens again. */}
      {shownQuestion && !shownAnswered && (
        <div
          className={`tab:hidden fixed inset-0 z-[95] ${showWork ? 'flex flex-col justify-end' : 'hidden'}`}
          role="dialog"
          aria-modal="true"
          aria-label="Working space"
        >
          <div className="absolute inset-0 bg-ink/60" onClick={() => setShowWork(false)} aria-hidden="true" />
          <div className="relative w-full max-h-[88vh] overflow-y-auto bg-card rounded-t-card border-outline border-b-0 border-line-strong px-4 pt-3 pb-8 animate-slide-up">
            <div className="flex justify-end mb-1">
              <IconButton label="Close the working space" icon="close" onClick={() => setShowWork(false)} />
            </div>
            <WorkPane
              key={shownQuestion.id}
              question={shownQuestion}
              stage="answering"
              mode="practice"
              hintLevel={bonusShown ? bonusHintLevel : hintLevel}
              onHintLevelUp={bonusShown ? openBonusHint : openHint}
              onLessonBeforeAnswer={bonusShown ? tookBonusLessonBeforeAnswer : tookLessonBeforeAnswer}
              onLessonChange={onPaneLesson}
              active={showWork}
            />
          </div>
        </div>
      )}

      {/* ── Step player sheet (phones) ── */}
      {showSteps && shownQuestion && (
        <div
          className="tab:hidden fixed inset-0 z-[95] flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Step by step solution"
        >
          <div className="absolute inset-0 bg-ink/60" onClick={() => setShowSteps(false)} aria-hidden="true" />
          <div className="relative w-full max-h-[88vh] overflow-y-auto bg-card rounded-t-card border-outline border-b-0 border-line-strong px-4 pt-3 pb-8 animate-slide-up">
            <div className="flex items-center justify-between gap-3 mb-3">
              <p className="font-display text-title text-ink inline-flex items-center gap-2">
                <Icon name="book" size={24} tone="action" /> Step by step
              </p>
              <button
                type="button"
                autoFocus
                onClick={() => setShowSteps(false)}
                aria-label="Close the steps"
                className="ui-iconbtn shrink-0 rounded-control hover:border-line-strong [--icon-fill:transparent]"
              >
                <Icon name="close" size={24} />
              </button>
            </div>
            <StepPlayer key={shownQuestion.id} question={shownQuestion} />
          </div>
        </div>
      )}

      {/* ── The lesson sheet ("See it move", after answering; every screen size) ──
          Opened from the result. Nearly full height on phones, a centred box from `tab`,
          with the board taking the height the rest leaves. A dialog: closing it puts
          focus back on the button that opened it. The lesson only exists while the
          sheet is open, so closing it stops the voice. */}
      {showTeach && shownQuestion && shownAnswered && (
        <LessonSheet label={LESSON_LABEL} onClose={() => setShowTeach(false)}>
          <TeachPlayer
            key={shownQuestion.id}
            questionId={shownQuestion.id}
            onClose={() => setShowTeach(false)}
            onAskSparky={() => { setShowTeach(false); requestOpenSparky(); }}
            closeLabel="Back to the question"
            fallback={<StepPlayer question={shownQuestion} />}
            fill
          />
        </LessonSheet>
      )}

      {/* ── The lesson from a `teach` link (every screen size) ──
          The session opened on a question the child asked Sparky to explain, so
          the lesson is already playing over it. Closing it (the cross, Escape, or
          the button at its end) brings up the offer of a similar question. The
          lesson only exists while this is open, so closing it stops the voice. */}
      {linked === 'lesson' && phase === 'answering' && (
        <LessonSheet label="Explain it to me" onClose={() => setLinked('after')} closeOnBackdrop={false}>
          <TeachPlayer
            key={currentQuestion.id}
            questionId={currentQuestion.id}
            onClose={() => setLinked('after')}
            onAskSparky={() => { setLinked('after'); requestOpenSparky(); }}
            closeLabel="Now let me try"
            fallback={<StepPlayer question={currentQuestion} />}
            fill
          />
        </LessonSheet>
      )}
    </WidePage>
  );
}
