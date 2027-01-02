// The kill switch for Adventure's quest dress (design/adventure/ADVENTURE-2-PLAN.md,
// owner decision 6, 1 Jan 2027). Server-only in practice: ADVENTURE_QUESTS is not a
// NEXT_PUBLIC_ variable, so the browser never sees it; the app's layout reads it and
// hands the answer down (src/components/shell/AppLook.tsx, src/lib/look/dress.ts).

/**
 * `ADVENTURE_QUESTS`: default ON. Off only for `off`, `false`, `0` or `no` (any case,
 * spaces ignored); unset, empty or anything else means on.
 *
 * On: a child who chose Adventure gets the quest dress on the practice question, its
 * feedback and the session end (the trail, the lantern, camp).
 * Off: Adventure is colours only on those screens, exactly as before the quest dress
 * (the Notebook-shaped parts in Adventure's tokens). Notebook never changes either way.
 *
 * Like every env change on Vercel, a new value takes effect with the next deployment.
 */
export function isAdventureQuestsOn(env: Record<string, string | undefined> = process.env): boolean {
  const v = env.ADVENTURE_QUESTS;
  if (v === undefined) return true;
  const s = v.trim().toLowerCase();
  return !(s === 'off' || s === 'false' || s === '0' || s === 'no');
}
