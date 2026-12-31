/**
 * Putting saved chat history together with what is already on screen.
 *
 * Sparky's chat opens with a request for the saved conversation. The child can
 * type and send before that request comes back, so the screen may already hold
 * their message (and even a reply). When the history arrives it goes first, and
 * everything already on screen that is not in it follows, in its own order.
 * Nothing the child sent or was sent is ever dropped.
 */

export interface MergeableMessage {
  id: string;
}

export function mergeHistory<T extends MergeableMessage>(history: T[], onScreen: T[]): T[] {
  const known = new Set(history.map((m) => m.id));
  return [...history, ...onScreen.filter((m) => !known.has(m.id))];
}
