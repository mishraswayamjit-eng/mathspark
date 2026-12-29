# Pick a chapter (Phase 3): design note

Status: content foundation built, nothing wired into the app. The chapter map is in
`src/lib/chapters/` (Grades 4 and 5, 44 topics, 144 chapters, every bank question placed).
Counts per chapter: `design/next-level/chapter-map-audit.md`.

## What the child sees

On a topic's page, under the usual "Practise" button, a short list headed **Pick a chapter**.
One row per chapter, in teaching order:

- the chapter name ("Fraction of a number")
- one line under it ("Find 3/4 of 36, and multiply fractions.")
- how many questions it has ("95 questions")
- where the child stands, if they have tried it: Not started / Getting there / Strong
  (worked out from their last 10 answers in that chapter, the same rule as `mastery.ts`)

Tapping a row starts normal practice, limited to that chapter. When the chapter runs out of
new questions, the child is told kindly ("You've done every question in this chapter!") and
offered the whole topic. Practice never drifts out of the chapter silently.

Topics with one chapter (Grade 5 Triangles) show no list.

## How practice would be limited

Practice already goes through `/api/questions/next?topicId=&subTopic=…` →
`getNextQuestionWithLadder` (`src/lib/adaptive.ts`). That reads the topic's questions "light"
(`id, subTopic, nodeId`), filters them in the app, then reads full rows for at most 200.

**A. A `chapter` query parameter, resolved on the server by `chapterFor` (recommended).**
The route accepts `chapter=gr5_fractions.of`, checks it is a chapter of the topic, and the
light read also takes `questionText` and `questionLatex`, so the in-app filter can keep only
the questions where `chapterFor(q).id === chapter`.
- No schema change, no bank-sync change. The rules live in code with their tests, so a fix
  to a rule is live on the next deploy, and the app and the audit always agree.
- Cost: the light read carries two text columns. The biggest topic is about 300 rows of
  short text; classifying the 307 Grade 5 equations took 17 ms cold and 4 ms warm (Node, this laptop).
- Risk: low. Without the parameter, behaviour is exactly as today.

**B. A stored `chapterId` column on `Question`, filled by the bank sync.**
- Faster: a database filter on one indexed column, no text read.
- Needs a schema change (owner approval and a Neon snapshot of production first).
- `scripts/bank/sync.mjs` must fill it. Questions that never pass through the sync
  (AI-authored, textbook imports) need it filled where they are saved, or they never show up in
  any chapter.
- A rule change only takes effect once the sync re-runs on every row. Until then the stored
  value and the code can disagree.

**C. A build-time file mapping question id to chapter.** No schema change, but it must be added
to `outputFileTracingIncludes`, it covers bank questions only, and it goes stale the same way
as B.

**Recommendation:** build A. Move to B only if timing shows the light read with text is slow.
The map's ids (`<nodeId>.<slug>`) would carry over unchanged.

## Living Maths and solved examples

Each chapter can offer "See one solved". It picks a question in the chapter that has an
"Explain it to me" lesson (`teachFor`) or a Living Maths board (`livingLessonFor`; Grade 5
nodes in `LIVING_NODES`), and plays it before practice starts. Nothing new is generated:
the lessons already exist and are checked. How many chapters have at least one such
question has not been measured yet. It is a small addition to `scripts/chapters/audit.mjs`
(read `data/teach/` and the registry) and should be counted before this is promised.

## What is not possible yet

- **Grades 6 to 9:** no chapter map. The same pattern would extend to them, one topic at a time.
- **Questions without a topic node** (some AI-authored rows may have no `nodeId`): `chapterFor`
  returns null, so these stay out of chapter practice. They are still served in whole-topic
  practice.
- **Standing per chapter is not stored.** It would be worked out per request from the child's
  attempts in the topic (option A), or from the stored column (option B). XP, mastery and
  grading do not change. The topic's `Progress` row stays the record.
- **Lopsided difficulty:** several chapters are nearly all one level. Grade 5 "Solving simple
  equations" is 178 Easy out of 180, "Cost, change and price of one" is 81 Easy out of 81, and
  "Trickier equations" has no Easy questions. In a chapter, the difficulty ladder must fall
  back to the levels that exist rather than leave the chapter.
- **Mock tests and the diagnostic** are not affected and should stay whole-topic.

## Open questions for the owner

1. Show the question count to children, or only to parents?
2. Split very large one-level chapters further (Grade 5 simple equations, 180), or leave them?
3. Should a picked chapter stick for the next visit, or reset to the whole topic each time?
4. Is per-chapter standing worth showing in the first version, or chapter names only?
5. Which grade next after 4 and 5?
