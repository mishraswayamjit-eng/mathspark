'use client';

import { useEffect, useState } from 'react';

/**
 * Does this question have an "Explain it to me" lesson?
 *
 * Asks the light `?check=1` form of the lesson route, which answers yes or no
 * without sending the lesson. Each question is asked about once per visit, so
 * the side pane and the result panel can both use this for the same question.
 *
 * A check that cannot get an answer (the network drops, the server is busy or
 * slow, a sign-in has lapsed) is asked again a little later, twice. If it still
 * cannot tell, the lesson is offered anyway: the lesson itself then says kindly
 * that it did not open (with "Try again"), or that there is no lesson and shows
 * the steps instead, and the server still holds back a lesson in a test in
 * progress. A slow or failed check never hides the lesson button for good.
 */

export type TeachAvailability = 'checking' | 'yes' | 'no';

/** How long one check may take before it counts as no answer. */
export const CHECK_TIMEOUT_MS = 8000;
/** The waits before asking again after a check with no answer. */
export const RETRY_DELAYS_MS: readonly number[] = [1500, 4000];

const known: Record<string, boolean> = {};
const pending: Record<string, Promise<boolean | null>> = {};

function has(map: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(map, key);
}

/** Lets the player record what it found out (a 404 means there is no lesson; a lesson that loads means yes). */
export function rememberTeachAvailability(questionId: string, available: boolean): void {
  known[questionId] = available;
}

/**
 * One check: true or false when the server answered, null when it could not be asked
 * or did not answer (not remembered, so it is asked again).
 */
export function checkTeachAvailable(questionId: string): Promise<boolean | null> {
  if (has(known, questionId)) return Promise.resolve(known[questionId]);
  if (has(pending, questionId)) return pending[questionId];

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS) : null;
  const asked: Promise<boolean | null> = fetch(
    `/api/teach/${encodeURIComponent(questionId)}?check=1`,
    controller ? { signal: controller.signal } : undefined,
  )
    .then((res) => (res.ok ? (res.json() as Promise<{ available?: boolean }>) : null))
    .then((data) => {
      if (!data || typeof data.available !== 'boolean') return null;
      known[questionId] = data.available;
      return data.available;
    })
    .catch(() => null)
    .then((answer) => {
      if (timer) clearTimeout(timer);
      delete pending[questionId];
      return answer;
    });

  pending[questionId] = asked;
  return asked;
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Ask, and ask again after each of `delays` while there is no answer. True or false
 * when the server answered; true when it never did (offer the lesson: it explains
 * itself if it cannot open). `alive` false stops the asking (the screen has moved on).
 */
export async function askTeachAvailable(
  questionId: string,
  opts: { delays?: readonly number[]; wait?: (ms: number) => Promise<void>; alive?: () => boolean } = {},
): Promise<boolean> {
  const delays = opts.delays ?? RETRY_DELAYS_MS;
  const wait = opts.wait ?? pause;
  const alive = opts.alive ?? (() => true);
  for (let i = 0; ; i++) {
    const answer = await checkTeachAvailable(questionId);
    if (answer !== null) return answer;
    if (i >= delays.length || !alive()) return true;
    await wait(delays[i]);
    if (!alive()) return true;
  }
}

export function useTeachAvailable(questionId: string | null | undefined): TeachAvailability {
  const [answer, setAnswer] = useState<{ id: string; yes: boolean } | null>(null);

  useEffect(() => {
    if (!questionId) return;
    let live = true;
    askTeachAvailable(questionId, { alive: () => live }).then((yes) => {
      if (live) setAnswer({ id: questionId, yes });
    });
    return () => { live = false; };
  }, [questionId]);

  if (!questionId) return 'no';
  if (answer && answer.id === questionId) return answer.yes ? 'yes' : 'no';
  if (has(known, questionId)) return known[questionId] ? 'yes' : 'no';
  return 'checking';
}
