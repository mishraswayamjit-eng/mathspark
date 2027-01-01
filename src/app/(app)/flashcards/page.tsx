'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { logError } from '@/lib/logger';
import { useStudent } from '@/components/shell/StudentProvider';
import { useRouter } from 'next/navigation';
import type { FlashcardDeck, FlashcardStats } from '@/types';
import FlashcardsHub from '@/components/flashcard/FlashcardsHub';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';

// The flashcards hub (Notebook look). The data and the routes are here; the
// layout is FlashcardsHub (src/components/flashcard/FlashcardsHub.tsx).

// ── Page ─────────────────────────────────────────────────────────────────────

export default function FlashcardsPage() {
  const router = useRouter();
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [stats, setStats] = useState<FlashcardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The child's grade comes from the student the app shell loaded; the grade
  // stored on the device is only a fallback (it can be missing or another child's).
  const { student } = useStudent();
  const shellGradeRef = useRef<number | null>(null);
  shellGradeRef.current = student && student.grade >= 2 && student.grade <= 9 ? student.grade : null;

  useEffect(() => {
    const sid = localStorage.getItem('mathspark_student_id');
    const grade = shellGradeRef.current !== null
      ? String(shellGradeRef.current)
      : (localStorage.getItem('mathspark_student_grade') || '4');
    if (!sid) { router.replace('/start'); return; }

    let live = true;
    setLoading(true);
    setFetchError(false);
    fetch(`/api/flashcards?grade=${grade}`)
      .then((r) => { if (!r.ok) throw new Error(`flashcards ${r.status}`); return r.json(); })
      .then((data) => {
        if (!live) return;
        setDecks(data.decks ?? []);
        setStats(data.stats ?? null);
        // Cache due count for BottomNav badge
        const dueDeck = (data.decks ?? []).find((d: FlashcardDeck) => d.id === 'due');
        if (dueDeck) {
          try { localStorage.setItem('mathspark_cards_due', String(dueDeck.dueCount)); } catch {}
        }
      })
      .catch((err) => {
        logError('[flashcards] fetch', err);
        if (live) setFetchError(true);
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const openDeck = useCallback((deckId: string, mode: string = 'classic') => {
    router.push(`/flashcards/session?deck=${deckId}&mode=${mode}`);
  }, [router]);

  return (
    <WidePage className="min-h-screen bg-paper px-4 pb-[calc(32px_+_var(--shell-bottom,0px))] tab:px-0 tab:pb-12">
      <div className="-mx-4 tab:mx-0">
        <PageHeader
          title="Sparky's Cards"
          subtitle="Flip, match and race through your cards"
          onBack={() => (window.history.length > 1 ? router.back() : router.push('/practice'))}
        />
      </div>

      <div className="pt-4 tab:pt-2">
        <FlashcardsHub
          decks={decks}
          stats={stats}
          loading={loading}
          fetchError={fetchError}
          onOpen={openDeck}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      </div>
    </WidePage>
  );
}
