// Pure presentation helpers for the Profile screen: no database, no browser APIs.

export interface PickableTopic {
  id: string;
  name: string;
}

/**
 * The chosen topics that belong to this grade, in the order of the book. Ids
 * saved for another grade (or since removed from the topic tree) are left out,
 * so the count matches the chips the child can see.
 */
export function chosenTopics<T extends PickableTopic>(chosenIds: string[], gradeTopics: T[]): T[] {
  const chosen: Record<string, boolean> = {};
  (Array.isArray(chosenIds) ? chosenIds : []).forEach((id) => {
    if (typeof id === 'string') chosen[id] = true;
  });
  return gradeTopics.filter((t) => chosen[t.id] === true);
}

/** "3 chosen", for the closed topic picker. */
export function chosenLabel(count: number): string {
  if (!(count > 0)) return 'None chosen yet';
  return `${Math.floor(count)} chosen`;
}

/** Up to `max` names, then "and 2 more", for the line under a closed picker. */
export function chosenNames(topics: PickableTopic[], max: number = 3): string {
  if (topics.length === 0) return '';
  const shown = topics.slice(0, Math.max(1, max)).map((t) => t.name);
  const rest = topics.length - shown.length;
  return rest > 0 ? `${shown.join(', ')} and ${rest} more` : shown.join(', ');
}
