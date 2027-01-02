// Sparky's fixed story lines for Adventure quests (design/adventure/ADVENTURE-2-PLAN.md
// 2.4 "Words"). Fixed copy, like src/lib/tutor/reactions.ts: no model writes these. The
// help ladder's own lines (RETRY_LINES in src/components/practice/helpLadder.ts) and the
// tutor's reactions are reused unchanged; these only frame them.
//
// Kind words only: never Wrong, Incorrect, Failed or Error (checked in the tests). No
// pressure: nothing counts down, nothing is lost.

export const QUEST_LINES = {
  /** Standing line while the child thinks (no tutor line showing). */
  thinking: "Take your time. I'm right here.",
  /** A Challenge stone is on screen. */
  challenge: 'A Challenge stone! It is exam-style. Read it twice, then go.',
  /** First miss: the lantern (first hint) and one more go. */
  lantern: "I've lit the lantern. Look at the hint, then have one more go.",
  /** The answer is shown after help: the stone still counts as crossed. */
  learned: 'Nothing is lost. This one is now a stone you have learned.',
  /** Right first time. */
  right: 'Yes! One step closer to camp.',
  /** Right first time on a Challenge stone. */
  challengeRight: 'That was exam-style, and you cleared it. Brilliant!',
  /** Right on the second go. */
  secondGoRight: 'You found it. That stone is yours now.',
} as const;

/** Headings of the Adventure moments (the help ladder's kind lines stay as they are). */
export const QUEST_HEADINGS = {
  challengeCleared: 'Challenge stone cleared!',
  lantern: "Sparky's lantern",
  way: 'Sparky walks the way with you',
  campDone: 'Quest complete!',
  windowLit: 'A new window is lit',
} as const;

/**
 * The tutor's line to show beside a quest question. A line said while the question was
 * still open (the welcome "The first question is up.", a hint, a pause) belongs to that
 * open question: once it is answered, and no new line came with the answer, the line
 * gives way to the standing line instead of staying up beside the result.
 *   caption      the tutor's line now ('' for none)
 *   answered     the question on screen has been answered
 *   openCaption  the line that was up while this same question was open (null: not known)
 */
export function companionCaption(caption: string, answered: boolean, openCaption: string | null): string {
  return answered && caption !== '' && caption === openCaption ? '' : caption;
}

/** Camp's line under the heading: true to the session, never a telling-off. */
export function campLine(right: number, total: number): string {
  if (total <= 0) return 'You reached camp. Nice exploring today!';
  if (right === total) return 'You reached camp, and every stone was right first time. Amazing!';
  if (right / total >= 0.5) return 'You reached camp. Brilliant steady work!';
  return 'You reached camp. Every stone you crossed with Sparky is one you have learned.';
}
