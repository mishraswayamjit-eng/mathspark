'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useFlashcardDeck } from '@/hooks/useFlashcardDeck';
import dynamic from 'next/dynamic';
import Confetti from '@/components/Confetti';
import Sparky from '@/components/Sparky';
import { useSounds } from '@/hooks/useSounds';
import { useConceptSuggestions } from '@/hooks/useConceptSuggestions';
import WhatsNextSheet from '@/components/WhatsNextSheet';
import { shuffle } from '@/lib/shuffle';
import type { FlashCard } from '@/types';
import type { WhatsNextSuggestion } from '@/lib/whatsNext';
import { logError } from '@/lib/logger';

const KatexRenderer = dynamic(() => import('@/components/KatexRenderer'), { ssr: false });

// ── Types ────────────────────────────────────────────────────────────────────

interface CardWithProgress extends FlashCard {
  leitnerBox: number;
  timesSeen: number;
  timesCorrect: number;
  streakOnCard: number;
}

interface MatchTile {
  id: string;        // unique tile ID
  pairId: string;    // shared between front + back of same card
  text: string;      // display text
  formula?: string;  // optional KaTeX
  type: 'front' | 'back';
}

type Phase = 'loading' | 'memorize' | 'playing' | 'complete';

const PAIR_COUNTS = [6, 8, 10]; // progressive difficulty
const MEMORIZE_MS = 3000;       // brief peek time

// ── Match Complete Screen ────────────────────────────────────────────────────

function MatchComplete({
  pairs,
  moves,
  timeSeconds,
  level,
  onNextLevel,
  onPlayAgain,
  onDone,
  suggestions,
}: {
  pairs: number;
  moves: number;
  timeSeconds: number;
  level: number;
  onNextLevel: (() => void) | null;
  onPlayAgain: () => void;
  onDone: () => void;
  suggestions?: WhatsNextSuggestion[];
}) {
  const efficiency = pairs > 0 ? Math.round((pairs / moves) * 100) : 0;
  const stars = efficiency >= 90 ? 3 : efficiency >= 60 ? 2 : 1;
  const mins = Math.floor(timeSeconds / 60);
  const secs = timeSeconds % 60;

  return (
    <div className="fixed inset-0 z-50 bg-paper flex flex-col items-center justify-center px-6 animate-fade-in">
      {stars >= 3 && <Confetti />}

      <div className={stars >= 3 ? 'animate-sparky-dance' : 'animate-sparky-bounce'}>
        <Sparky mood={stars >= 3 ? 'celebrating' : stars >= 2 ? 'happy' : 'encouraging'} size={80} />
      </div>

      <h1 className="text-display text-ink mt-3 mb-1">
        {stars >= 3 ? 'Perfect Memory!' : stars >= 2 ? 'Great Matching!' : 'Keep Practicing!'}
      </h1>

      {/* Stars */}
      <div className="flex gap-2 mb-4">
        {[1, 2, 3].map((s) => (
          <span key={s} className={`text-3xl ${s <= stars ? '' : 'opacity-20'}`}>
            ⭐
          </span>
        ))}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 w-full max-w-xs mb-6">
        <div className="bg-card border-2 border-line rounded-tile p-2.5 text-center">
          <p className="text-lg font-black text-ink tabular-nums">{pairs}</p>
          <p className="text-xs font-bold text-ink-muted">Pairs</p>
        </div>
        <div className="bg-card border-2 border-line rounded-tile p-2.5 text-center">
          <p className="text-lg font-black text-ink tabular-nums">{moves}</p>
          <p className="text-xs font-bold text-ink-muted">Moves</p>
        </div>
        <div className="bg-card border-2 border-line rounded-tile p-2.5 text-center">
          <p className="text-lg font-black text-ink tabular-nums">
            {mins > 0 ? `${mins}m${secs}s` : `${secs}s`}
          </p>
          <p className="text-xs font-bold text-ink-muted">Time</p>
        </div>
      </div>

      {/* Buttons */}
      <div className="w-full max-w-xs space-y-3">
        {onNextLevel && (
          <button
            onClick={onNextLevel}
            className="ui-btn ui-btn-primary w-full"
          >
            Next Level ({PAIR_COUNTS[level + 1]} pairs) 🚀
          </button>
        )}
        <button
          onClick={onPlayAgain}
          className="ui-btn w-full"
        >
          Play Again
        </button>
        {suggestions && suggestions.length > 0 ? (
          <WhatsNextSheet suggestions={suggestions} />
        ) : (
          <button
            onClick={onDone}
            className="w-full py-3.5 rounded-control font-extrabold text-ink-muted text-sm bg-transparent"
          >
            Done
          </button>
        )}
      </div>
    </div>
  );
}

// ── Main Tap Match Component ─────────────────────────────────────────────────

interface TapMatchSessionProps {
  deckId: string;
  conceptId?: string | null;
}

export default function TapMatchSession({ deckId, conceptId }: TapMatchSessionProps) {
  const router = useRouter();
  const { fetchDeck } = useFlashcardDeck(deckId, { limit: 40 });
  const { playCorrect, playWrong, playStreak, playMastery } = useSounds();

  const [phase, setPhase] = useState<Phase>('loading');
  const [level, setLevel] = useState(0); // index into PAIR_COUNTS
  const [tiles, setTiles] = useState<MatchTile[]>([]);
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [matchedPairIds, setMatchedPairIds] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [totalPairs, setTotalPairs] = useState(0);
  const [isLocked, setIsLocked] = useState(false); // prevent taps during mismatch animation
  const [consecutiveMatches, setConsecutiveMatches] = useState(0);

  const sessionSavedRef = useRef(false);
  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const allCardsRef = useRef<CardWithProgress[]>([]);
  // Pairs the child started from (turned first) and then missed: matched
  // later, they are not counted as known.
  const missedPairsRef = useRef<Set<string>>(new Set());

  // Concept journey suggestions
  const whatsNextSuggestions = useConceptSuggestions(
    conceptId ?? null, 'flashcards', phase === 'complete',
  );

  // ── Setup a level ──────────────────────────────────────────────────────────

  const setupLevel = useCallback((lvl: number, cards: CardWithProgress[]) => {
    const pairCount = PAIR_COUNTS[lvl] ?? 6;
    const selected = shuffle(cards).slice(0, pairCount);
    setTotalPairs(selected.length);

    // Create tile pairs: one "front" tile and one "back" tile per card
    const tilePairs: MatchTile[] = [];
    for (const card of selected) {
      tilePairs.push({
        id: `${card.id}_front`,
        pairId: card.id,
        text: card.front,
        formula: card.formula,
        type: 'front',
      });
      tilePairs.push({
        id: `${card.id}_back`,
        pairId: card.id,
        text: card.back,
        type: 'back',
      });
    }

    setTiles(shuffle(tilePairs));
    missedPairsRef.current = new Set();
    setFlippedIds([]);
    setMatchedPairIds(new Set());
    setMoves(0);
    setConsecutiveMatches(0);
    setIsLocked(false);
    setLevel(lvl);
    setPhase('memorize');
  }, []);

  // ── Load deck ──────────────────────────────────────────────────────────────

  const loadDeck = useCallback(() => {
    fetchDeck()
      .then((data) => {
        if (!data || data.cards.length === 0) {
          setPhase('complete');
        } else {
          allCardsRef.current = data.cards as CardWithProgress[];
          setupLevel(0, data.cards as CardWithProgress[]);
        }
      })
      .catch((err) => { logError('[TapMatch] fetch deck', err); router.replace('/flashcards'); });
  }, [fetchDeck, router, setupLevel]);

  useEffect(() => { loadDeck(); }, [loadDeck]);

  // ── Memorize phase (brief peek) ───────────────────────────────────────────

  useEffect(() => {
    if (phase !== 'memorize') return;

    const t = setTimeout(() => {
      setPhase('playing');
      setStartTime(Date.now());
      setElapsed(0);
    }, MEMORIZE_MS);

    return () => clearTimeout(t);
  }, [phase]);

  // ── Elapsed timer ──────────────────────────────────────────────────────────

  useEffect(() => {
    if (phase !== 'playing') {
      if (elapsedRef.current) clearInterval(elapsedRef.current);
      return;
    }

    elapsedRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    return () => {
      if (elapsedRef.current) clearInterval(elapsedRef.current);
    };
  }, [phase, startTime]);

  // ── Save session on complete ───────────────────────────────────────────────

  useEffect(() => {
    if (phase !== 'complete' || sessionSavedRef.current) return;
    sessionSavedRef.current = true;

    const sid = localStorage.getItem('mathspark_student_id');
    if (!sid || totalPairs === 0) return;

    playMastery();

    // One card per pair; a pair counts as known only when it was matched
    // without a miss from its first tile.
    fetch('/api/flashcards/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'match',
        cardsReviewed: totalPairs,
        cardsCorrect: Math.max(0, totalPairs - missedPairsRef.current.size),
        duration: elapsed,
      }),
    }).catch((err) => logError('[fetch]', err));
  }, [phase, totalPairs, elapsed, playMastery]);

  // ── Handle tile tap ────────────────────────────────────────────────────────

  const handleTap = useCallback(
    (tileId: string) => {
      if (phase !== 'playing' || isLocked) return;

      const tile = tiles.find((t) => t.id === tileId);
      if (!tile) return;

      // Already matched or already flipped
      if (matchedPairIds.has(tile.pairId) || flippedIds.includes(tileId)) return;

      const newFlipped = [...flippedIds, tileId];

      if (newFlipped.length === 1) {
        // First card of pair
        setFlippedIds(newFlipped);
        return;
      }

      if (newFlipped.length === 2) {
        setFlippedIds(newFlipped);
        setMoves((m) => m + 1);

        const [firstId, secondId] = newFlipped;
        const first = tiles.find((t) => t.id === firstId)!;
        const second = tiles.find((t) => t.id === secondId)!;

        if (first.pairId === second.pairId && first.type !== second.type) {
          // Match!
          const newMatched = new Set(matchedPairIds);
          newMatched.add(first.pairId);
          setMatchedPairIds(newMatched);
          setFlippedIds([]);
          const newConsec = consecutiveMatches + 1;
          setConsecutiveMatches(newConsec);

          // Update Leitner (fire-and-forget)
          const sid = localStorage.getItem('mathspark_student_id');
          if (sid) {
            fetch('/api/flashcards/progress', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ cardId: first.pairId, correct: !missedPairsRef.current.has(first.pairId) }),
            }).catch((err) => logError('[fetch]', err));
          }

          if (newConsec >= 3) {
            playStreak();
          } else {
            playCorrect();
          }

          // Check win
          if (newMatched.size === totalPairs) {
            setTimeout(() => setPhase('complete'), 500);
          }
        } else {
          // Mismatch — flip back after delay. The card turned first was not
          // matched to its answer, so it no longer counts as known.
          missedPairsRef.current.add(first.pairId);
          setConsecutiveMatches(0);
          setIsLocked(true);
          playWrong();

          setTimeout(() => {
            setFlippedIds([]);
            setIsLocked(false);
          }, 800);
        }
      }
    },
    [phase, isLocked, tiles, flippedIds, matchedPairIds, totalPairs, consecutiveMatches, playCorrect, playWrong, playStreak],
  );

  // ── Compute grid columns ───────────────────────────────────────────────────

  const tileCount = tiles.length;
  const gridCols = tileCount <= 12 ? 3 : 4;

  // ── Render: Loading ────────────────────────────────────────────────────────

  if (phase === 'loading') {
    return (
      <div className="min-h-screen bg-paper flex flex-col items-center justify-center">
        <div className="text-5xl animate-sparky-bounce mb-4">🧩</div>
        <p className="text-ink-muted text-label">Preparing match game...</p>
      </div>
    );
  }

  // ── Render: Complete ───────────────────────────────────────────────────────

  if (phase === 'complete') {
    const canNextLevel = level + 1 < PAIR_COUNTS.length && allCardsRef.current.length >= (PAIR_COUNTS[level + 1] ?? 999);

    return (
      <MatchComplete
        pairs={totalPairs}
        moves={moves}
        timeSeconds={elapsed}
        level={level}
        onNextLevel={canNextLevel ? () => {
          sessionSavedRef.current = false;
          setupLevel(level + 1, allCardsRef.current);
        } : null}
        onPlayAgain={() => {
          sessionSavedRef.current = false;
          setupLevel(level, allCardsRef.current);
        }}
        onDone={() => router.push(conceptId ? `/learn/concept-map?open=${conceptId}` : '/flashcards')}
        suggestions={whatsNextSuggestions}
      />
    );
  }

  // ── Render: Memorize + Playing ─────────────────────────────────────────────

  const isMemorize = phase === 'memorize';
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      {/* ── Top bar ──────────────────────────────────────────────────────────── */}
      <div className="sticky top-0 z-30 bg-ink px-4 py-2.5">
        <div className="flex items-center justify-between max-w-md mx-auto">
          <button
            onClick={() => router.push('/flashcards')}
            aria-label="Close" className="w-12 h-12 -ml-3 -my-2 flex items-center justify-center text-white text-lg font-bold"
          >
            <span aria-hidden="true">✕</span>
          </button>

          <div className="flex items-center gap-3">
            {isMemorize && (
              <span className="text-xs font-bold text-star animate-pulse">
                👀 Memorize!
              </span>
            )}
            {!isMemorize && (
              <>
                <span className="text-xs font-bold text-white tabular-nums">
                  {matchedPairIds.size}/{totalPairs} pairs
                </span>
                <span className="text-xs font-bold text-white/70 tabular-nums">
                  {moves} moves
                </span>
              </>
            )}
          </div>

          <span className="text-xs font-bold text-white tabular-nums">
            {mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`}
          </span>
        </div>

        {/* Progress bar */}
        {!isMemorize && totalPairs > 0 && (
          <div className="ui-meter max-w-md mx-auto mt-1.5 h-3">
            <div
              className="h-full bg-action rounded-full transition-[width] duration-300"
              style={{ width: `${(matchedPairIds.size / totalPairs) * 100}%` }}
            />
          </div>
        )}
      </div>

      {/* Level label */}
      <div className="text-center pt-3 pb-2">
        <span className="ui-chip">
          Level {level + 1} · {totalPairs} pairs
        </span>
      </div>

      {/* ── Tile grid ────────────────────────────────────────────────────────── */}
      <div className="flex-1 flex items-start justify-center px-3 pb-6">
        <div
          className="grid gap-2 w-full max-w-md"
          style={{
            gridTemplateColumns: `repeat(${gridCols}, 1fr)`,
          }}
        >
          {tiles.map((tile) => {
            const isMatched = matchedPairIds.has(tile.pairId);
            const isFlipped = isMemorize || flippedIds.includes(tile.id) || isMatched;

            return (
              <button
                key={tile.id}
                onClick={() => handleTap(tile.id)}
                disabled={isMemorize || isMatched}
                className={`
                  relative rounded-control transition-[transform,background-color,border-color,opacity] duration-300 aspect-[3/4]
                  flex items-center justify-center p-2 text-center overflow-hidden min-h-0
                  ${isMatched
                    ? 'bg-success-soft border-2 border-success scale-95'
                    : isFlipped
                    ? 'bg-card border-2 border-ink shadow-hard-xs'
                    : 'bg-soft border-2 border-line active:scale-95'
                  }
                `}
              >
                {isFlipped ? (
                  <div className="animate-fade-in">
                    {/* Type badge */}
                    <span className={`absolute top-1 right-1.5 text-xs font-extrabold rounded-full px-1.5 ${
                      tile.type === 'front' ? 'text-ink bg-soft' : 'text-white bg-ink'
                    }`}>
                      {tile.type === 'front' ? 'Q' : 'A'}
                    </span>

                    {tile.formula ? (
                      <KatexRenderer latex={tile.formula} displayMode={false} className="text-ink text-xs" />
                    ) : (
                      <p className={`text-xs font-bold leading-tight ${
                        isMatched ? 'text-ink' : 'text-ink'
                      }`}>
                        {tile.text.length > 60 ? tile.text.slice(0, 57) + '...' : tile.text}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-2xl">🃏</span>
                    <span className="text-xs text-ink-muted font-bold">TAP</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
