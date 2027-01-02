'use client';

import { useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useStudent } from '@/components/shell/StudentProvider';

export interface DeckResponse {
  cards: unknown[];
  deckName: string;
  topicColor?: string;
}

/**
 * Shared hook that provides a `fetchDeck` function for loading flashcard decks.
 * Handles auth check + URL building. Consumers handle post-processing.
 *
 * The deck is for the signed-in child's grade (from the app shell). The grade
 * stored on the device is not used: it can be missing or another child's. When
 * the shell has no grade yet, none is sent and the server uses the child's own.
 *
 * `withOptions`: ask the server for each card's four quiz choices (Quiz Blitz,
 * Speed Round), so the card bank is never bundled into the page.
 *
 * Resolves null only when no child is signed in (after sending them to /start).
 * A request that does not come back (network, server) rejects: the caller logs it
 * and shows the kind "That didn't load." state, so it never looks like an empty deck.
 *
 * Usage:
 *   const { fetchDeck } = useFlashcardDeck(deckId);
 *   useEffect(() => { fetchDeck().then(data => { ... }).catch(showLoadFailed); }, [fetchDeck]);
 */
export function useFlashcardDeck(deckId: string, options?: { limit?: number; withOptions?: boolean }) {
  const router = useRouter();
  const { student } = useStudent();
  const gradeRef = useRef<number | null>(null);
  gradeRef.current = student && student.grade >= 2 && student.grade <= 9 ? student.grade : null;

  const fetchDeck = useCallback((): Promise<DeckResponse | null> => {
    const sid = localStorage.getItem('mathspark_student_id');
    if (!sid) {
      router.replace('/start');
      return Promise.resolve(null);
    }

    const params = new URLSearchParams({ deck: deckId });
    if (gradeRef.current !== null) params.set('grade', String(gradeRef.current));
    if (options?.limit) params.set('limit', String(options.limit));
    if (options?.withOptions) params.set('options', '1');

    return fetch(`/api/flashcards/deck?${params}`)
      .then((r) => {
        if (!r.ok) throw new Error(`flashcards/deck ${r.status}`);
        return r.json();
      })
      .then((data): DeckResponse => ({
        cards: data.cards ?? [],
        deckName: data.deckName ?? deckId,
        topicColor: data.topicColor,
      }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckId]);

  return { fetchDeck };
}
