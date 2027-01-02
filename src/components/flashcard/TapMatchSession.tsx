'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useFlashcardDeck } from '@/hooks/useFlashcardDeck';
import dynamic from 'next/dynamic';
import { GameScreen, GameTopBar, GameLoading, GameLoadFailed, CountChip, Meter, SessionEnd, StatTile } from './GameParts';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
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
    <SessionEnd
      mood={stars >= 3 ? 'cheering' : stars >= 2 ? 'hello' : 'kind'}
      dance={stars >= 3}
      confetti={stars >= 3}
      title={stars >= 3 ? 'Perfect memory!' : stars >= 2 ? 'Great matching!' : 'Keep practising!'}
      big={
        <div className="flex gap-2" role="img" aria-label={`${stars} of 3 stars`}>
          {[1, 2, 3].map((n) => (
            <Icon key={n} name="star" size={44} tone={n <= stars ? 'star' : 'none'} className={n <= stars ? 'text-ink' : 'text-line'} />
          ))}
        </div>
      }
      stats={
        <div className="grid grid-cols-3 gap-2.5">
          <StatTile icon="puzzle" value={pairs} label="Pairs" />
          <StatTile icon="target" value={moves} label="Moves" />
          <StatTile icon="clock" value={mins > 0 ? `${mins}m${secs}s` : `${secs}s`} label="Time" />
        </div>
      }
      actions={
        <>
          {onNextLevel && (
            <Button full iconEnd="arrow-right" onClick={onNextLevel}>Next level ({PAIR_COUNTS[level + 1]} pairs)</Button>
          )}
          <Button variant={onNextLevel ? 'secondary' : 'primary'} full icon="replay" onClick={onPlayAgain}>Play again</Button>
          {suggestions && suggestions.length > 0 ? (
            <WhatsNextSheet suggestions={suggestions} />
          ) : (
            <Button variant="secondary" full onClick={onDone}>Done</Button>
          )}
        </>
      }
    />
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
  // The deck did not come back: a kind "try again" (see useFlashcardDeck).
  const [loadFailed, setLoadFailed] = useState(false);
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
    setLoadFailed(false);
    fetchDeck()
      .then((data) => {
        if (!data || data.cards.length === 0) {
          setPhase('complete');
        } else {
          allCardsRef.current = data.cards as CardWithProgress[];
          setupLevel(0, data.cards as CardWithProgress[]);
        }
      })
      .catch((err) => { logError('[TapMatch] fetch deck', err); setLoadFailed(true); });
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
    }).then((r) => { if (!r.ok) throw new Error(`flashcards/session ${r.status}`); }).catch((err) => logError('[TapMatch] save session', err));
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
            }).then((r) => { if (!r.ok) throw new Error(`flashcards/progress ${r.status}`); }).catch((err) => logError('[TapMatch] save progress', err));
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
  // Full class names so Tailwind keeps them. Phone: 3 or 4 columns; from `tab`
  // the tiles turn landscape and there is room for more.
  const gridCols = tileCount <= 12 ? 'grid-cols-3 tab:grid-cols-4' : 'grid-cols-4 tab:grid-cols-5';

  // ── Render: Loading ────────────────────────────────────────────────────────

  if (phase === 'loading' && loadFailed) {
    return <GameLoadFailed title="Tap Match" onRetry={loadDeck} />;
  }

  if (phase === 'loading') {
    return <GameLoading title="Tap Match" label="Getting your match game ready" />;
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
    <GameScreen>
      <GameTopBar
        title="Tap Match"
        icon="puzzle"
        sub={`Level ${level + 1} · ${totalPairs} pairs`}
        onClose={() => router.push('/flashcards')}
        closeLabel="Close"
        progress={
          !isMemorize && totalPairs > 0 ? (
            <Meter pct={matchedPairIds.size / totalPairs} />
          ) : (
            <p className="text-label font-extrabold text-hint-ink inline-flex items-center gap-1.5" role="status">
              <Icon name="search" size={20} tone="hint" /> Memorise!
            </p>
          )
        }
        right={
          <>
            {!isMemorize && (
              <>
                <CountChip icon="puzzle">{matchedPairIds.size}/{totalPairs} pairs</CountChip>
                <CountChip className="hidden min-[480px]:inline-flex">{moves} moves</CountChip>
              </>
            )}
            <CountChip icon="clock">{mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`}</CountChip>
          </>
        }
      />

      {/* Level label (phone; the top bar carries it from tab) */}
      <div className="text-center pb-3 tab:hidden">
        <span className="ui-chip">
          Level {level + 1} · {totalPairs} pairs
        </span>
      </div>

      {/* ── Tile grid ────────────────────────────────────────────────────────── */}
      <div className={`mx-auto w-full max-w-[960px] grid gap-2 tab:gap-3 ${gridCols}`}>
        {tiles.map((tile) => {
          const isMatched = matchedPairIds.has(tile.pairId);
          const isFlipped = isMemorize || flippedIds.includes(tile.id) || isMatched;

          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => handleTap(tile.id)}
              disabled={isMemorize || isMatched}
              className={`relative rounded-tile border-2 transition-[transform,background-color,border-color,box-shadow] duration-300 aspect-[3/4] tab:aspect-[4/3] flex items-center justify-center p-2 tab:p-3 text-center overflow-hidden min-h-[48px] ${
                isMatched
                  ? 'bg-success-soft border-success scale-95'
                  : isFlipped
                  ? 'bg-card border-line-strong shadow-hard-sm'
                  : 'bg-action-soft border-line-strong/50 hover:border-line-strong active:scale-95'
              }`}
            >
              {isFlipped ? (
                <div className="animate-fade-in min-w-0">
                  {/* Type badge */}
                  <span className={`absolute top-1 right-1.5 text-caption font-extrabold rounded-full px-1.5 border ${
                    tile.type === 'front' ? 'text-ink bg-soft border-line' : 'text-card bg-ink border-line-strong'
                  }`}>
                    {tile.type === 'front' ? 'Q' : 'A'}
                  </span>

                  {tile.formula ? (
                    <KatexRenderer latex={tile.formula} displayMode={false} className="text-ink text-caption tab:text-label" />
                  ) : (
                    <p className="text-caption tab:text-label font-bold leading-tight text-ink [overflow-wrap:anywhere]">
                      {tile.text.length > 60 ? tile.text.slice(0, 57) + '...' : tile.text}
                    </p>
                  )}
                  {isMatched ? <span className="sr-only"> (matched)</span> : null}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <Icon name="cards" size={28} tone="action" className="text-ink" />
                  <span className="text-caption text-ink font-bold">Tap</span>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </GameScreen>
  );
}
