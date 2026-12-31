// Whether the exam-readiness score may be shown to a child or a parent.
//
// The score on Progress and on the report (`readinessScore()` in
// `src/lib/student/progressView.ts`) and the Brain Engine's own one
// (`computeExamReadiness()`) are not yet a fair picture of exam readiness: the
// first shows about 60 for a child who has started 1 topic of 24 and ignores
// mock tests, and neither uses the saved target score (design/G5-REVIEW.md,
// item 3). Until it is rebuilt the number and its label stay hidden, and the
// screens show plain facts instead (topics started, topics Strong, the last
// test). The calculations are kept.
//
// Server side only: the switch is a Vercel env setting, read by the API that
// feeds the screens (`examReadinessShown` in GET /api/dashboard) and by the
// Brain Engine before it hands the score to the Home narration.
// `EXAM_READINESS=on` brings the old number back; anything else (or unset) hides it.

/** True only when `EXAM_READINESS` is `on`. */
export function isExamReadinessShown(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return (env.EXAM_READINESS ?? '').trim().toLowerCase() === 'on';
}
