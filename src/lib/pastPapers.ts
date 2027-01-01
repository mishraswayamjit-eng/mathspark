import { EXAM_LABEL_LIKE, EXAM_LABEL_REAL } from '@/lib/practice/ladder';
import type { LadderInfo } from '@/lib/practice/ladderTypes';

// The "Past papers" switch (owner decision, 1 Jan 2027). The owner has not yet cleared the
// rights to IPM past papers, so everything in the app that offers or names them can be
// switched off in one step, without changing anything else:
//   - the "Past papers" section of the Tests screen and its labels ("Past paper",
//     "Quick test, full mock and past papers");
//   - starting a past-paper test (POST /api/mock-tests with type `pyq`): refused with a
//     kind line, never an error;
//   - the "Real exam" name of a topic's last practice step, which reads "Exam-style";
//   - the IPM predictor (it is built from past papers): the page /exam-prep/predictor is
//     not found, the Exam tips link to it is gone, and GET /api/ipm-predictor refuses
//     with a kind line (owner decision, 1 Jan 2027).
// What practice and the mock tests serve does not change either way.
//
// Pure, no server imports: the server reads the switch (isPastPapersEnabled) and hands the
// answer to client code (PastPapersSetting in the app's layout, or the API's reply).

/**
 * `PAST_PAPERS_ENABLED`: default ON (today's behaviour). Off only for `off`, `false`, `0`
 * or `no` (any case, spaces ignored); unset, empty or anything else means on. The one
 * place that decides it. A Vercel setting: a change takes effect with the next deployment.
 */
export function isPastPapersEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const v = env.PAST_PAPERS_ENABLED;
  if (v === undefined) return true;
  const w = v.trim().toLowerCase();
  return !(w === 'off' || w === 'false' || w === '0' || w === 'no');
}

/** What a child hears when a past-paper test is asked for while the switch is off. */
export const PAST_PAPERS_OFF_MESSAGE = "That test isn't here just now. A quick test or a full mock is ready for you.";

/** What the predictor API answers while the switch is off (403). */
export const PREDICTOR_OFF_MESSAGE = "The exam predictor isn't here just now. Strategy Bank and Mistake Patterns are ready for you.";

/** The name of a past-paper test already taken, while the switch is off. */
export const PAST_PAPER_NEUTRAL_LABEL = 'Practice paper';

/** The practice screen's line under "Tests". */
export function testsRowLine(pastPapersOn: boolean): string {
  return pastPapersOn ? 'Quick test, full mock and past papers' : 'Quick test and full mock';
}

/** A topic ladder in the words the switch allows: with it off, the last step is never "Real exam". */
export function ladderWording(info: LadderInfo, pastPapersOn: boolean): LadderInfo {
  if (pastPapersOn) return info;
  if (!info.steps.some((s) => s.label === EXAM_LABEL_REAL)) return info;
  return {
    ...info,
    steps: info.steps.map((s) => (s.label === EXAM_LABEL_REAL ? { ...s, label: EXAM_LABEL_LIKE } : s)),
  };
}
