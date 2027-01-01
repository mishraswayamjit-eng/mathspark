import type { StreakMilestone } from '@/lib/flashcardXP';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type MasteryLevel = 'NotStarted' | 'Practicing' | 'Mastered';
export type AnswerKey = 'A' | 'B' | 'C' | 'D';

export interface Student {
  id: string;
  name: string;
  grade: number;
  createdAt: string;
  parentEmail?: string | null;
}

export interface Topic {
  id: string;
  name: string;
  chapterNumber: string;
  grade: number;
}

export interface StepItem {
  step: number;
  text: string;
  latex?: string;
}

// ── Interactive question types ────────────────────────────────────────────────

export type InteractionType = 'tapToColor' | 'dragToSort' | 'chartTap' | 'tileBuild' | 'numberLine';

export interface TapToColorData {
  shape: 'rectangle' | 'circle';
  totalParts: number;
  correctCount: number;
  correctIndices?: number[];
  columns?: number;
  label?: string;
}

export interface DragToSortData {
  items: string[];
  correctOrder: number[];
  instruction?: string;
}

export interface ChartTapData {
  diagramType: string;
  correctRegion: string;
  regions: Array<{ id: string; label: string; x: number; y: number; width: number; height: number }>;
}

/** Build-the-answer: tap tiles to fill the blanks in an expression or worked line. */
export interface TileBuildData {
  /** Pieces of the line in order; `null` marks a blank the student fills. */
  parts: Array<string | null>;
  /** Tiles on offer (include distractors). */
  tiles: string[];
  /** The tile text expected in each blank, in order. */
  solution: string[];
  /** Other fully correct fillings, e.g. where two blanks may be swapped. */
  alsoCorrect?: string[][];
  instruction?: string;
}

/** Drag a point to a value on a number line. */
export interface NumberLineData {
  min: number;
  max: number;
  /** Distance between the positions the point snaps to (1, 0.5, 0.25, 0.1 …). */
  step: number;
  /** Put a number under every Nth tick. Defaults to a readable spacing. */
  labelEvery?: number;
  correctValue: number;
  /** Hide the live "your point is at …" readout when it would give the answer away. */
  hideValue?: boolean;
  instruction?: string;
}

export type InteractionData =
  | TapToColorData
  | DragToSortData
  | ChartTapData
  | TileBuildData
  | NumberLineData;

export interface Question {
  id: string;
  topicId: string;
  subTopic: string;
  difficulty: Difficulty;
  questionText: string;
  questionLatex: string;
  option1: string;
  option2: string;
  option3: string;
  option4: string;
  correctAnswer: AnswerKey;
  hint1: string;
  hint2: string;
  hint3: string;
  stepByStep: StepItem[];  // already parsed from JSON
  misconceptionA: string;
  misconceptionB: string;
  misconceptionC: string;
  misconceptionD: string;
  source: string;
  year?: number | null;
  questionNumber?: number | null;
  interactionType?: InteractionType;
  interactionData?: InteractionData;
  /** The figure this question needs and the pictures for its solution steps, when it has them. */
  visual?: import('@/lib/figures/types').ServedVisual;
  /** Authored narration: the words the voice says for this question, when it has them. */
  speech?: QuestionSpeech;
  /** Server signatures for the lines read aloud from this question (src/lib/speech/voiceSign.ts). */
  voiceSigs?: Record<string, string>;
}

/**
 * The spoken script for one question, written offline and checked to say the
 * same numbers as the printed text (scripts/speech/validate.py). Each list
 * lines up with what it narrates: four options, three hints, one entry per step.
 * `hints` and `steps` are empty where the solution must stay hidden.
 */
export interface QuestionSpeech {
  q: string;
  options: string[];
  hints: string[];
  steps: string[];
}

export interface Progress {
  id: string;
  studentId: string;
  topicId: string;
  attempted: number;
  correct: number;
  mastery: MasteryLevel;
  updatedAt: string;
  topic?: Topic;
}

export interface TopicWithProgress extends Topic {
  mastery: MasteryLevel;
  attempted: number;
  correct: number;
}

export interface DiagnosticAnswer {
  topicId: string;
  questionId: string;
  isCorrect: boolean;
}

export interface DiagnosticResult {
  topicId: string;
  topicName: string;
  correct: number;
  total: number;
  status: 'Strong' | 'Learning' | 'NotYet';
}

export interface RecentSession {
  topicId:   string;
  topicName: string;
  attempted: number;
  correct:   number;
  createdAt: string; // ISO timestamp of most recent attempt in session
}

export interface DashboardData {
  student: Student;
  stats: {
    totalSolved: number;
    topicsMastered: number;
    streakDays: number;
    totalLifetimeXP: number;
  };
  topics: TopicWithProgress[];
  weeklyData: Array<{ date: string; count: number }>;
  weakestTopicId:   string | null;
  weakestTopicName: string | null;
  recentActivity:   RecentSession[];
  subscriptionTier: number; // 0=free, 1=Starter, 2=Advanced, 3=Unlimited
  /** True only when the server allows the exam-readiness score (`EXAM_READINESS=on`). */
  examReadinessShown?: boolean;
  /** The last finished test (right answers out of its questions), or null. */
  lastMockTest?: { score: number; totalQuestions: number } | null;
}

// ── Profile types ─────────────────────────────────────────────────────────────

export interface ProfileStats {
  totalSolved: number;
  totalAttempted: number;
  topicsMastered: number;
  streakDays: number;
  maxConsecutiveCorrect: number;
  fastCorrects: number;        // correct answers completed in < 10 seconds
}

export interface ProfileData {
  student: Student;
  stats: ProfileStats;
  topics: TopicWithProgress[];
  weeklyData: Array<{ date: string; count: number }>;
  weakestTopicId: string | null;
}

// ── Chat types ───────────────────────────────────────────────────────────────

export type ChatRole = 'user' | 'assistant';
export type ChatMode = 'general' | 'quiz' | 'topic' | 'homework';

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: ChatRole;
  content: string;
  createdAt: string;
}

export interface ConversationSession {
  id: string;
  studentId: string;
  mode: ChatMode;
  topicId?: string;
  createdAt: string;
  messages: ChatMessage[];
}

// ── Chapter node types ────────────────────────────────────────────────────────

export type CrownLevel = 0 | 1 | 2 | 3 | 4 | 5;
export type NodeState = 'locked' | 'not_started' | 'practicing' | 'current' | 'completed';
export interface TopicNode {
  topic: TopicWithProgress;
  state: NodeState;
  crownLevel: CrownLevel;
  prerequisiteLabel: string;
}

// ── Mock test types ───────────────────────────────────────────────────────────

export type TestType = 'quick' | 'half' | 'full' | 'ipm' | 'pyq' | 'mega' | 'timed';
/** The year of a real past paper. Which years exist depends on the grade (see listPastPapers). */
export type PYQYear = number;

export interface TestConfig {
  type: TestType;
  topicIds?: string[];
  studentId: string;
  year?: PYQYear;  // for type === 'pyq'
}

export interface MockTest {
  id: string;
  studentId: string;
  type: TestType;
  totalQuestions: number;
  timeLimitMs: number;
  startedAt: string;
  completedAt?: string | null;
  score?: number | null;
  accuracy?: number | null;
  status: 'in_progress' | 'completed' | 'abandoned';
}

export interface MockTestResponse {
  id: string;
  mockTestId: string;
  questionId: string;
  question?: Question;
  questionNumber: number;
  selectedAnswer?: string | null;
  isCorrect?: boolean | null;
  timeTakenMs: number;
  flagged: boolean;
  answeredAt?: string | null;
}

export interface MockTestDetail extends MockTest {
  responses: MockTestResponse[];
}

export interface TopicResult {
  topicId: string;
  topicName: string;
  correct: number;
  total: number;
  accuracy: number;
  avgTimeMs: number;
}

export interface Recommendation {
  type: 'priority' | 'speed' | 'strength';
  topicId: string;
  topicName: string;
  reason: string;
}

// ── Leaderboard / League types ────────────────────────────────────────────

export type LeagueTier = 1 | 2 | 3 | 4 | 5;
export type LeagueTierName = 'Bronze' | 'Silver' | 'Gold' | 'Diamond' | 'Champion';
export type AwardType = 'most_improved' | 'speed_demon' | 'accuracy_king' | 'explorer';

export interface LeagueMember {
  studentId:   string;
  displayName: string;   // falls back to first name
  avatarColor: string;
  weeklyXP:    number;
  rank:        number;   // live rank computed at query time
  isMe:        boolean;
  promoted:    boolean;
  demoted:     boolean;
}

export interface LeagueData {
  leagueId:    string;
  leagueName:  LeagueTierName;
  tier:        LeagueTier;
  weekStart:   string;  // ISO
  weekEnd:     string;  // ISO
  members:     LeagueMember[];
  myRank:      number;
  myWeeklyXP:  number;
  totalMembers: number;
  promoteCount: number;
  demoteCount:  number;
}

export interface WeeklyAwardData {
  awardType: AwardType;
  value:     string;
  studentId: string;
  displayName: string;
}

export interface LastWeekResult {
  league:      LeagueData | null;
  myRank:      number | null;
  promoted:    boolean;
  demoted:     boolean;
  awards:      WeeklyAwardData[];
  myPromotion: { from: LeagueTierName; to: LeagueTierName } | null;
}

export interface PublicProfile {
  studentId:        string;
  displayName:      string;
  avatarColor:      string;
  currentLeagueTier: number;
  totalLifetimeXP:  number;
  totalSolved:      number;
  topicsMastered:   number;
  currentStreak:    number;
  joinedAt:         string;
  awards:           WeeklyAwardData[];
}

// ── Flashcard types ──────────────────────────────────────────────────────────

export type FlashcardCategory = 'concept' | 'formula' | 'rule' | 'trick' | 'mental_math' | 'warm_up';
export type FlashcardMode = 'classic' | 'quiz' | 'speed' | 'match' | 'warmup' | 'voice';
export type LeitnerBox = 1 | 2 | 3 | 4 | 5;

export interface FlashCard {
  id: string;
  grade: number;
  topicId: string;
  topicName: string;
  front: string;
  back: string;
  formula?: string;
  visual?: string;
  difficulty: number;         // 1-3
  category: string;           // FlashcardCategory
  ipmFrequency?: string;
  tags?: string[];
  keywords?: string[];
}

export interface FlashcardProgressData {
  cardId: string;
  leitnerBox: number;         // 1-5 (Power Level)
  nextReviewAt: string;       // ISO date
  timesSeen: number;
  timesCorrect: number;
  streakOnCard: number;
}

export interface FlashcardDeck {
  id: string;                 // topicId or 'due' | 'quick' | 'mental_math'
  name: string;
  cardCount: number;
  dueCount: number;
  mastered: number;           // cards in box 4-5
  total: number;
  topicColor: string;
  boxDistribution?: number[]; // [unseen, box1, box2, box3, box4, box5]
}

export interface FlashcardStats {
  totalCards: number;
  totalSeen: number;
  totalMastered: number;      // cards in box 4-5
  studyStreak: number;        // consecutive days reviewing
  newCardsToday: number;      // new cards introduced today
  maxNewPerDay: number;       // daily cap (5)
  streakMultiplier: number;   // 1.0–1.5x based on streak length
  milestoneProgress: {
    current: number;          // current streak days
    target: number;           // next milestone target days
    progress: number;         // 0–1 toward next milestone
    nextMilestone: StreakMilestone | null;
  } | null;
}
