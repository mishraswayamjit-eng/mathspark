import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import {
  getFlashcardsForGrade,
  getFlashcardsByTopic,
  getAllFlashcards,
} from '@/data/flashcardData';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { shuffle } from '@/lib/shuffle';
import { istDayStart } from '@/lib/sharedUtils';
import { logError } from '@/lib/logger';
import type { QuizOption } from '@/lib/quizBlitz';
import type { FlashCard } from '@/types';

export const dynamic = 'force-dynamic';

// Per-child data: never stored by the browser or any shared cache.
const NO_STORE = { 'Cache-Control': 'private, no-store' };

// Leitner box → review interval in days
const BOX_INTERVALS = [0, 1, 2, 5, 14, 30]; // index 0 unused; box 1→1d, box 2→2d, etc.

/**
 * Four answer choices (A-D) for a quiz card: the card's own back text, and
 * three distractors from the same grade, same topic first, each a different
 * text. Built on the server so the quiz modes do not need the card bank.
 */
function generateMCQOptions(
  correctCard: FlashCard,
  gradePool: FlashCard[],
  usedDistractorIds: Set<string>,
): QuizOption[] {
  const correctText = correctCard.back.trim();

  // Collect distractor candidates (prioritize same topic, same grade)
  const sameTopic = gradePool.filter(
    (c) => c.topicId === correctCard.topicId && c.id !== correctCard.id && c.back.trim() !== correctText,
  );
  const sameGrade = gradePool.filter(
    (c) =>
      c.id !== correctCard.id &&
      c.back.trim() !== correctText &&
      c.topicId !== correctCard.topicId,
  );

  // Priority: same topic first, then same grade, avoid already-used
  const pool = [
    ...shuffle(sameTopic.filter((c) => !usedDistractorIds.has(c.id))),
    ...shuffle(sameGrade.filter((c) => !usedDistractorIds.has(c.id))),
    ...shuffle(sameTopic), // fallback: reuse if needed
    ...shuffle(sameGrade),
  ];

  // Pick 3 unique distractors (unique by back text)
  const distractors: FlashCard[] = [];
  const usedTexts = new Set([correctText.toLowerCase()]);

  for (const card of pool) {
    if (distractors.length >= 3) break;
    const text = card.back.trim().toLowerCase();
    if (!usedTexts.has(text)) {
      usedTexts.add(text);
      distractors.push(card);
      usedDistractorIds.add(card.id);
    }
  }

  // Build options array
  const labels = ['A', 'B', 'C', 'D'];
  const rawOptions = [
    { text: correctCard.back, isCorrect: true },
    ...distractors.map((d) => ({ text: d.back, isCorrect: false })),
  ];

  // Pad if we couldn't find enough distractors
  while (rawOptions.length < 4) {
    rawOptions.push({ text: '—', isCorrect: false });
  }

  // Shuffle and assign labels
  const shuffled = shuffle(rawOptions);
  return shuffled.map((opt, i) => ({
    id: labels[i],
    text: opt.text,
    isCorrect: opt.isCorrect,
  }));
}

/**
 * GET /api/flashcards/deck?studentId=xxx&grade=N&deck=due|quick|mental_math|voice|<topicId>
 *
 * Returns an ordered list of FlashCard objects for the session.
 * - "due": cards where nextReviewAt <= now, ordered by leitnerBox ASC (weakest first)
 * - "quick": 10 smart-selected cards (prioritize box 1-2, mix in unseen)
 * - "mental_math": warm_up + mental_math category cards
 * - "voice": concept + formula + rule cards for verbal active recall (15 cards)
 * - "warmup": pre-exam warm-up mix (warm_up, formula, rule, trick, concept)
 * - <topicId>: all cards for that topic, due ones first
 */
export async function GET(req: Request) {
  const studentId = await getAuthenticatedStudentId();
  if (!studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const deckId = searchParams.get('deck') ?? 'quick';
  // Quiz modes ask for the four answer choices of each card, built here so the
  // whole card bank never has to be sent to the device.
  const withOptions = searchParams.get('options') === '1';

  try {

  // The grade asked for (a deep link can ask for another grade's cards), else
  // the signed-in child's own grade.
  const askedGrade = parseInt(searchParams.get('grade') ?? '', 10);
  let grade = askedGrade >= 2 && askedGrade <= 9 ? askedGrade : 0;
  if (!grade) {
    const me = await prisma.student.findUnique({ where: { id: studentId }, select: { grade: true } });
    grade = me?.grade ?? 4;
  }

  // ── Resolve candidate cards ─────────────────────────────────────────────
  let candidates: FlashCard[];

  if (deckId === 'voice') {
    // Voice Recall: concept, formula, and rule cards are best for verbal recall
    candidates = getFlashcardsForGrade(grade).filter(
      (c) => c.category === 'concept' || c.category === 'formula' || c.category === 'rule',
    );
  } else if (deckId === 'mental_math') {
    candidates = getFlashcardsForGrade(grade).filter(
      (c) => c.category === 'mental_math' || c.category === 'warm_up',
    );
  } else if (deckId === 'warmup') {
    // Pre-exam warm-up: all categories, prioritize warm_up + formula + trick
    candidates = getFlashcardsForGrade(grade);
  } else if (deckId === 'due' || deckId === 'quick') {
    candidates = getFlashcardsForGrade(grade);
  } else {
    // topicId
    candidates = getFlashcardsByTopic(grade, deckId);
    // Not a topic of this grade: use the topic's cards of ONE other grade, the
    // nearest one (the lower on a tie), never a mix of grades.
    if (candidates.length === 0) {
      const inTopic = getAllFlashcards().filter((c) => c.topicId === deckId);
      let nearest = 0;
      for (let i = 0; i < inTopic.length; i++) {
        const g = inTopic[i].grade;
        const d = Math.abs(g - grade);
        const best = Math.abs(nearest - grade);
        if (!nearest || d < best || (d === best && g < nearest)) nearest = g;
      }
      candidates = nearest ? getFlashcardsByTopic(nearest, deckId) : [];
    }
  }

  if (candidates.length === 0) {
    return NextResponse.json({ cards: [], deckName: 'Empty Deck' });
  }

  const cardIds = candidates.map((c) => c.id);

  // ── Fetch progress for these cards ──────────────────────────────────────
  const progress = await prisma.flashcardProgress.findMany({
    where: { studentId, cardId: { in: cardIds } },
    select: {
      cardId: true,
      leitnerBox: true,
      timesSeen: true,
      timesCorrect: true,
      streakOnCard: true,
      nextReviewAt: true,
    },
  });
  const progressMap = new Map(progress.map((p) => [p.cardId, p]));
  const now = new Date();

  // ── Daily new card cap: max 5 new cards introduced today ────────────────
  const todayStart = istDayStart(now); // the child's day in India
  const newCardsSeenToday = await prisma.flashcardProgress.count({
    where: {
      studentId,
      lastSeenAt: { gte: todayStart },
      timesSeen: 1, // first-time seen today
    },
  });
  const MAX_NEW_PER_DAY = 5;
  const newCardBudget = Math.max(0, MAX_NEW_PER_DAY - newCardsSeenToday);

  // ── Build ordered deck ──────────────────────────────────────────────────
  let deck: FlashCard[];

  if (deckId === 'due') {
    // Cards the child has seen before that are due now come FIRST, lowest box
    // first (most urgent). Never-seen cards only fill what is left of the 20.
    // (They used to sort in front, as "box 0": a child with 12 cards due and
    // 20 or more unseen got 20 new cards, the due ones were never reviewed,
    // and "Flashcards are ready" on Home could never clear.)
    const seenDue: FlashCard[] = [];
    const neverSeen: FlashCard[] = [];
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const p = progressMap.get(c.id);
      if (!p) neverSeen.push(c);
      else if (new Date(p.nextReviewAt) <= now) seenDue.push(c);
    }
    seenDue.sort((a, b) => (progressMap.get(a.id)?.leitnerBox ?? 0) - (progressMap.get(b.id)?.leitnerBox ?? 0));
    // Cap at 20 per session to avoid anxiety
    deck = seenDue.concat(neverSeen).slice(0, 20);
  } else if (deckId === 'quick') {
    // Smart selection: prioritize box 1-2 due cards, then unseen, pad with box 3-4
    const due = candidates.filter((c) => {
      const p = progressMap.get(c.id);
      return p && p.leitnerBox <= 2 && new Date(p.nextReviewAt) <= now;
    });
    const unseen = candidates.filter((c) => !progressMap.has(c.id));
    const reinforcement = candidates.filter((c) => {
      const p = progressMap.get(c.id);
      return p && p.leitnerBox >= 3 && new Date(p.nextReviewAt) <= now;
    });

    // Cap unseen to daily new card budget
    const unseenCap = Math.min(3, newCardBudget);
    deck = [
      ...shuffle(due).slice(0, 5),
      ...shuffle(unseen).slice(0, unseenCap),
      ...shuffle(reinforcement).slice(0, 2),
    ].slice(0, 10);

    // If still < 10, pad with random candidates
    if (deck.length < 10) {
      const usedIds = new Set(deck.map((c) => c.id));
      const remaining = shuffle(candidates.filter((c) => !usedIds.has(c.id)));
      deck = [...deck, ...remaining.slice(0, 10 - deck.length)];
    }

    // Final shuffle so it's not always easy→hard
    deck = shuffle(deck);
  } else if (deckId === 'voice') {
    // Voice Recall: prioritize due concept/formula/rule cards, then unseen, cap at 15
    const due = candidates.filter((c) => {
      const p = progressMap.get(c.id);
      return p && new Date(p.nextReviewAt) <= now;
    });
    const unseen = candidates.filter((c) => !progressMap.has(c.id));
    const rest = candidates.filter((c) => {
      const p = progressMap.get(c.id);
      return p && new Date(p.nextReviewAt) > now;
    });
    const unseenCap = Math.min(5, newCardBudget);
    deck = [
      ...shuffle(due).slice(0, 8),
      ...shuffle(unseen).slice(0, unseenCap),
      ...shuffle(rest).slice(0, 2),
    ].slice(0, 15);
    // Shuffle final set
    deck = shuffle(deck);
  } else if (deckId === 'warmup') {
    // Warm-up: return a broad mix so client can split by category.
    // Include all cards, shuffle, cap at 40 (client picks ~20 across phases).
    deck = shuffle(candidates).slice(0, 40);
  } else {
    // Topic or mental_math: due cards first, then unseen, then rest
    const due: FlashCard[] = [];
    const unseen: FlashCard[] = [];
    const rest: FlashCard[] = [];

    for (const c of candidates) {
      const p = progressMap.get(c.id);
      if (!p) unseen.push(c);
      else if (new Date(p.nextReviewAt) <= now) due.push(c);
      else rest.push(c);
    }

    due.sort((a, b) => (progressMap.get(a.id)?.leitnerBox ?? 0) - (progressMap.get(b.id)?.leitnerBox ?? 0));
    // For topic decks the student explicitly chose this topic — don't block with daily cap.
    // Still prioritize due → unseen → rest, and limit session to 20 cards.
    deck = [...due, ...unseen, ...rest].slice(0, 20);
  }

  // ── Attach progress data to each card for the client ────────────────────
  // Distractors are not reused across the deck while others are left.
  const usedDistractorIds = new Set<string>();
  const cardsWithProgress = deck.map((c) => {
    const p = progressMap.get(c.id);
    return {
      ...c,
      leitnerBox: p?.leitnerBox ?? 0,
      timesSeen: p?.timesSeen ?? 0,
      timesCorrect: p?.timesCorrect ?? 0,
      streakOnCard: p?.streakOnCard ?? 0,
      ...(withOptions
        ? { options: generateMCQOptions(c, getFlashcardsForGrade(c.grade), usedDistractorIds) }
        : {}),
    };
  });

  // Derive deck name
  let deckName = 'Flashcards';
  if (deckId === 'due') deckName = 'Due for Review';
  else if (deckId === 'quick') deckName = 'Quick Review';
  else if (deckId === 'mental_math') deckName = 'Mental Math';
  else if (deckId === 'warmup') deckName = 'Pre-Exam Warm-Up';
  else if (deckId === 'voice') deckName = 'Voice Recall';
  else if (deck.length > 0) deckName = deck[0].topicName;

  return NextResponse.json(
    {
      cards: cardsWithProgress,
      deckName,
      totalInDeck: candidates.length,
      newCardsSeenToday,
      newCardBudget,
    },
    { headers: NO_STORE },
  );

  } catch (err) {
    logError('[flashcards/deck] Error:', err);
    // No raw message and no "Error" in a name a child could be shown.
    return NextResponse.json(
      { cards: [], deckName: 'Flashcards', error: 'Could not load the deck' },
      { status: 500, headers: NO_STORE },
    );
  }
}
