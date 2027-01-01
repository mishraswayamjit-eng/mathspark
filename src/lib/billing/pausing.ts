/**
 * Who stays active when a family has more children than its plan holds, and
 * who comes back when a place opens (design/SUBSCRIPTION-PLAN.md, section 3.4).
 * Pure and client safe. Nothing is ever deleted: a paused child keeps every
 * answer, badge and result, and only ever sees kind words.
 *
 *   Too many active    the most recently active stay (latest answer), the rest pause
 *   Places free        paused children come back, most recently active first
 *
 * Until a "choose who is active" screen exists, the children already active are
 * the ones kept first, so nobody is swapped while a family stays inside its cap.
 */

export interface PauseChild {
  id: string;
  planPausedAt: Date | null;
  /** When the child last answered a question; null when never. */
  lastActiveAt: Date | null;
  createdAt: Date;
}

export interface PausePlan {
  pause: string[];
  unpause: string[];
}

/** Most recently active first; then the older child first; then by id, so the order is always the same. */
function byRecentActivity(a: PauseChild, b: PauseChild): number {
  const at = a.lastActiveAt ? a.lastActiveAt.getTime() : -Infinity;
  const bt = b.lastActiveAt ? b.lastActiveAt.getTime() : -Infinity;
  if (at !== bt) return bt - at;
  const ac = a.createdAt.getTime();
  const bc = b.createdAt.getTime();
  if (ac !== bc) return ac - bc;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Does this family need the activity dates to settle who is active? (Saves a query when not.) */
export function needsPauseCheck(children: Pick<PauseChild, 'planPausedAt'>[], limit: number): boolean {
  const active = children.filter((c) => !c.planPausedAt).length;
  const paused = children.length - active;
  return active > limit || (paused > 0 && active < limit);
}

/** The children to pause and to bring back so the active ones fit `limit`. */
export function planPauses(children: PauseChild[], limit: number): PausePlan {
  const cap = Math.max(0, Math.floor(limit));
  const active = children.filter((c) => !c.planPausedAt).sort(byRecentActivity);
  const paused = children.filter((c) => c.planPausedAt).sort(byRecentActivity);
  if (active.length > cap) return { pause: active.slice(cap).map((c) => c.id), unpause: [] };
  const room = cap - active.length;
  return { pause: [], unpause: paused.slice(0, room).map((c) => c.id) };
}
