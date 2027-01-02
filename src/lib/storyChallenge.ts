/**
 * "Sparky's challenge" at the end of a maths story (data/math-stories.json).
 *
 * Owner decision, 1 Jan 2027 (audit S3): a challenge is shown only when the story carries
 * its answer, so a child who works it out can check it. No story has one yet, so the
 * challenge block is hidden and the stories are shown without it. An answer, when one is
 * added, must be computed and checked by a script (never written by hand or by a model).
 *
 * Pure: no file or network access.
 */

export interface StoryChallengeFields {
  sparkyQuestion?: unknown;
  sparkyAnswer?: unknown;
}

/** The challenge to show, or null when the story has no checked answer for it. */
export function storyChallenge(story: StoryChallengeFields): { question: string; answer: string } | null {
  const question = typeof story.sparkyQuestion === 'string' ? story.sparkyQuestion.trim() : '';
  const answer = typeof story.sparkyAnswer === 'string' ? story.sparkyAnswer.trim() : '';
  return question && answer ? { question, answer } : null;
}
