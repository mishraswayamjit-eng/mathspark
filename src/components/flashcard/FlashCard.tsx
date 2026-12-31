'use client';

import React, { useState, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import type { FlashCard as FlashCardType } from '@/types';
import Icon from '@/components/ui/Icon';
import Stamp from '@/components/ui/Stamp';

const KatexRenderer = dynamic(() => import('@/components/KatexRenderer'), { ssr: false });

// ── Types ────────────────────────────────────────────────────────────────────

interface FlashCardProps {
  card: FlashCardType;
  /** Called when swiped right ("Nailed it") */
  onSwipeRight?: () => void;
  /** Called when swiped left ("Still learning") */
  onSwipeLeft?: () => void;
  /** Number of remaining cards behind this one (for stacked deck visual) */
  deckSize?: number;
  /** Whether confidence buttons are rendered externally (back face bottom left empty) */
  showConfidenceSlot?: boolean;
  /** Start showing the back (the developer story only). */
  startFlipped?: boolean;
}

// ── Difficulty dots ──────────────────────────────────────────────────────────

const DifficultyDots = React.memo(function DifficultyDots({ level }: { level: number }) {
  return (
    <div className="flex items-center gap-1" role="img" aria-label={`Difficulty ${level} of 3`}>
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          aria-hidden="true"
          className={`w-2.5 h-2.5 rounded-full border-2 ${
            i <= level ? 'bg-ink border-line-strong' : 'bg-card border-line'
          }`}
        />
      ))}
    </div>
  );
});

// ── The index card's paper ───────────────────────────────────────────────────

// Ruled lines in pale indigo under a pink header line, like a real index card:
// the `ruled` utility (globals.css, token --card-ruling) and the header line
// (token --index-card-rule). Adventure: no rules and a plain warm header line.
// Decoration only.

// The face of the card: white, ink outline, hard shadow, ruled. Phone: a tall
// card; from `tab` a wide index card. Both faces and the cards behind share it.
const SIZE = 'w-full max-w-[420px] aspect-[4/5] max-h-[62vh] tab:max-w-[680px] tab:aspect-[8/5] tab:max-h-none';

// ── Main component ───────────────────────────────────────────────────────────

export default function FlashCard({
  card,
  onSwipeRight,
  onSwipeLeft,
  deckSize = 0,
  showConfidenceSlot = false,
  startFlipped = false,
}: FlashCardProps) {
  const [isFlipped, setIsFlipped] = useState(startFlipped);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [flyOff, setFlyOff] = useState<'left' | 'right' | null>(null);

  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // Refs for stable callbacks (avoid recreating handlers on every drag pixel)
  const dragXRef = useRef(0);
  const isDraggingRef = useRef(false);
  const flyOffRef = useRef<'left' | 'right' | null>(null);
  const onSwipeRightRef = useRef(onSwipeRight);
  const onSwipeLeftRef = useRef(onSwipeLeft);
  onSwipeRightRef.current = onSwipeRight;
  onSwipeLeftRef.current = onSwipeLeft;

  const SWIPE_THRESHOLD = 60;

  // ── Flip handler ─────────────────────────────────────────────────────────

  const handleFlip = useCallback(() => {
    if (isDraggingRef.current) return;
    setIsFlipped((prev) => !prev);
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault(); // Space would otherwise scroll the page
      handleFlip();
    }
  }, [handleFlip]);

  // ── Touch / swipe handlers ───────────────────────────────────────────────

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, t: Date.now() };
    isDraggingRef.current = false;
    setIsDragging(false);
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    // Only horizontal drags
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      isDraggingRef.current = true;
      dragXRef.current = dx;
      setIsDragging(true);
      setDragX(dx);
    }
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (!touchStartRef.current) return;
    const wasDragging = isDraggingRef.current;
    const dx = dragXRef.current;
    const wasShortTap = !wasDragging && Date.now() - touchStartRef.current.t < 300;

    if (wasDragging && Math.abs(dx) >= SWIPE_THRESHOLD) {
      const direction = dx > 0 ? 'right' : 'left';
      flyOffRef.current = direction;
      setFlyOff(direction);
      setTimeout(() => {
        if (direction === 'right') onSwipeRightRef.current?.();
        else onSwipeLeftRef.current?.();
        // Reset after callback
        flyOffRef.current = null;
        dragXRef.current = 0;
        setFlyOff(null);
        setDragX(0);
        setIsFlipped(false);
      }, 300);
    } else if (wasShortTap) {
      handleFlip();
    }

    if (!flyOffRef.current) { dragXRef.current = 0; setDragX(0); }
    isDraggingRef.current = false;
    setIsDragging(false);
    touchStartRef.current = null;
  }, [handleFlip]);

  // ── Mouse drag (desktop) ─────────────────────────────────────────────────

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    touchStartRef.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    isDraggingRef.current = false;
    setIsDragging(false);
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!touchStartRef.current || e.buttons !== 1) return;
    const dx = e.clientX - touchStartRef.current.x;
    const dy = e.clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      isDraggingRef.current = true;
      dragXRef.current = dx;
      setIsDragging(true);
      setDragX(dx);
    }
  }, []);

  const handleMouseUp = useCallback(() => {
    handleTouchEnd();
  }, [handleTouchEnd]);

  // ── Computed styles ──────────────────────────────────────────────────────

  const dragRotation = isDragging ? Math.min(Math.max(dragX * 0.05, -15), 15) : 0;

  const cardStyle: React.CSSProperties = flyOff
    ? {
        transform: `translateX(${flyOff === 'right' ? '120vw' : '-120vw'}) rotate(${flyOff === 'right' ? 30 : -30}deg)`,
        transition: 'transform 300ms ease-out',
      }
    : isDragging
    ? {
        transform: `translateX(${dragX}px) rotate(${dragRotation}deg)`,
        transition: 'none',
      }
    : {
        transform: 'translateX(0) rotate(0deg)',
        transition: 'transform 200ms ease-out',
      };

  const swipeIndicatorOpacity = Math.min(Math.abs(dragX) / SWIPE_THRESHOLD, 1);

  // Both faces: the index card. The words are large, and larger on wide screens.
  const face =
    'absolute inset-0 rounded-card flex flex-col overflow-hidden bg-card border-outline border-line-strong shadow-pop';

  return (
    <div className="relative w-full flex justify-center" style={{ perspective: '1200px' }}>
      {/* ── Stacked deck cards behind ──────────────────────────────────────── */}
      {deckSize >= 2 && (
        <div
          aria-hidden="true"
          className={`absolute rounded-card bg-card border-outline border-line-strong/40 shadow-card ${SIZE}`}
          style={{ transform: 'translate(10px, 12px)', zIndex: 0 }}
        />
      )}
      {deckSize >= 1 && (
        <div
          aria-hidden="true"
          className={`absolute rounded-card bg-card border-outline border-line-strong/60 shadow-card ${SIZE}`}
          style={{ transform: 'translate(5px, 6px)', zIndex: 1 }}
        />
      )}

      {/* ── Swipe indicators (stamps) ─────────────────────────────────────── */}
      {isDragging && dragX > 20 && (
        <div className="absolute top-6 left-6 z-50 pointer-events-none" style={{ opacity: swipeIndicatorOpacity }} aria-hidden="true">
          <Stamp tone="success" icon="check" className="text-title">Nailed it!</Stamp>
        </div>
      )}
      {isDragging && dragX < -20 && (
        <div className="absolute top-6 right-6 z-50 pointer-events-none" style={{ opacity: swipeIndicatorOpacity }} aria-hidden="true">
          <Stamp tone="star" icon="book" className="text-title">Still learning</Stamp>
        </div>
      )}

      {/* ── Main card container ───────────────────────────────────────────── */}
      <div
        ref={cardRef}
        className={`relative z-10 cursor-pointer select-none rounded-card ${SIZE}`}
        style={cardStyle}
        role="button"
        tabIndex={0}
        aria-pressed={isFlipped}
        aria-roledescription="flashcard"
        onKeyDown={handleKeyDown}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {/* ── Flip container: a simple 3D turn (instant under reduced motion) ── */}
        <div
          className="w-full h-full relative"
          style={{
            transformStyle: 'preserve-3d',
            transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
            transition: 'transform 450ms cubic-bezier(0.4, 0.0, 0.2, 1)',
          }}
        >
          {/* ── FRONT FACE ──────────────────────────────────────────────── */}
          <div
            className={`${face} ruled`}
            style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
            aria-hidden={isFlipped}
          >
            {/* Header: the topic and how hard, over the pink line */}
            <div className="flex items-center justify-between gap-3 px-4 tab:px-6 min-h-[58px] border-b-2 border-[color:var(--index-card-rule)] bg-card">
              <span className="ui-chip min-w-0 truncate">{card.topicName}</span>
              <DifficultyDots level={card.difficulty} />
            </div>

            {/* The question */}
            <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center px-5 tab:px-10 py-4 text-center gap-3">
              <p className="text-ink font-display text-heading tab:text-stage leading-snug [overflow-wrap:anywhere]">
                {card.front}
              </p>
              {card.formula && (
                <div className="mt-1 max-w-full overflow-x-auto">
                  <KatexRenderer latex={card.formula} displayMode className="text-ink text-heading" />
                </div>
              )}
            </div>

            {/* Tap hint */}
            <div className="pb-4 text-center">
              <p className="inline-flex items-center gap-1.5 text-label font-bold text-ink-muted">
                <Icon name="replay" size={18} tone="none" />
                Tap to reveal
              </p>
            </div>
          </div>

          {/* ── BACK FACE ───────────────────────────────────────────────── */}
          <div
            className={`${face} ruled`}
            style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
            aria-hidden={!isFlipped}
          >
            <div className="flex items-center gap-3 px-4 tab:px-6 min-h-[58px] border-b-2 border-[color:var(--index-card-rule)] bg-card">
              <span className="ui-chip bg-success-soft border-success text-success">
                <Icon name="check" size={16} tone="none" />
                Answer
              </span>
            </div>

            {/* The answer */}
            <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center px-5 tab:px-10 py-4 text-center gap-3">
              <p className="text-ink font-display text-heading tab:text-stage leading-snug [overflow-wrap:anywhere]">
                {card.back}
              </p>
              {card.formula && (
                <div className="mt-1 max-w-full overflow-x-auto bg-hl-mint/50 rounded-note px-3 py-2">
                  <KatexRenderer latex={card.formula} displayMode className="text-ink text-heading" />
                </div>
              )}
            </div>

            {/* Bottom: room for the buttons below, or the swipe line */}
            <div className="pb-4 px-4">
              {showConfidenceSlot ? (
                <div className="h-2" />
              ) : (
                <p className="text-center text-caption font-bold text-ink-muted">
                  Swipe right = Got it · Swipe left = Review again
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
