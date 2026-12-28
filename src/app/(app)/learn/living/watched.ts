// Which Living Maths lessons a child has watched to the end. Kept on this
// device only (localStorage), one list per child: it is a tick on a row and
// nothing more. It is never sent to the server and never touches XP or mastery.

const KEY_PREFIX = 'mathspark_living_watched_';
/** More than every lesson on the home; stops a damaged list growing without end. */
const MAX_KEPT = 200;

/** The storage key for one child (`null`: nobody known on this device yet). */
export function watchedKey(studentId: string | null | undefined): string {
  return KEY_PREFIX + (studentId ? studentId : 'me');
}

/** The stored text → question ids. Anything unreadable is an empty list. */
export function parseWatched(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: string[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const id: unknown = parsed[i];
      if (typeof id === 'string' && id !== '' && out.indexOf(id) === -1) out.push(id);
    }
    return out;
  } catch {
    return [];
  }
}

/** The list with this lesson added (once). */
export function addWatched(list: string[], questionId: string): string[] {
  if (!questionId || list.indexOf(questionId) !== -1) return list;
  const next = list.concat([questionId]);
  return next.length > MAX_KEPT ? next.slice(next.length - MAX_KEPT) : next;
}

/** The lessons this child has watched on this device. */
export function readWatched(studentId: string | null | undefined): string[] {
  try {
    return parseWatched(localStorage.getItem(watchedKey(studentId)));
  } catch {
    return [];
  }
}

/** Remember that this child watched a lesson to the end. */
export function markWatched(studentId: string | null | undefined, questionId: string): void {
  try {
    const key = watchedKey(studentId);
    const next = addWatched(parseWatched(localStorage.getItem(key)), questionId);
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Storage blocked or full: the lesson still played, only the tick is lost.
  }
}
