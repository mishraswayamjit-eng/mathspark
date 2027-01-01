import { NextResponse } from 'next/server';
import { getNextQuestionWithLadder } from '@/lib/adaptive';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { parseUnknownArray } from '@/lib/jsonFields';
import { logError } from '@/lib/logger';
import { loadLookupSoon } from '@/lib/figures/lazyLookup';
import { checkPracticeAccess, practiceBlockBody } from '@/lib/tierGate';
import { chapterForPractice } from '@/lib/chapters/offer';
import { levelForPractice } from '@/lib/practice/level';

// GET /api/questions/next?topicId=&subTopic=&exclude=&confidence=&chapter=&level=
export async function GET(req: Request) {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const topicId   = searchParams.get('topicId');
    const excludeParam = searchParams.get('exclude') ?? '';
    const excludeIds   = excludeParam ? excludeParam.split(',').filter(Boolean) : [];
    const subTopic     = searchParams.get('subTopic') ?? '';
    // Anything other than the two known values is ignored.
    const confidenceParam = searchParams.get('confidence');
    const confidence = confidenceParam === 'low' || confidenceParam === 'high' ? confidenceParam : undefined;
    // "Pick a chapter": honoured only for a known chapter of this very topic, in a grade
    // that offers chapters (src/lib/chapters/offer.ts). Anything else is ignored, never an error.
    const chapterParam = searchParams.get('chapter');
    // "Pick a level": only easy, medium or hard (src/lib/practice/level.ts). Anything
    // else is ignored and the session is Mixed (the adaptive mix), never an error.
    const level = levelForPractice(searchParams.get('level'));

    if (!topicId) {
      return NextResponse.json({ error: 'topicId required' }, { status: 400 });
    }

    // Paid-tier gate (grade locks, free trial, daily minutes). Does nothing
    // while payments are switched off (MONETIZATION_ENABLED = false).
    const blocked = await checkPracticeAccess(studentId, topicId);
    if (blocked) return NextResponse.json(practiceBlockBody(blocked), { status: 403 });

    const chapter = chapterParam ? chapterForPractice(topicId, subTopic, chapterParam) : null;
    // Without a level the call is exactly the one before "Pick a level".
    const picking = level
      ? getNextQuestionWithLadder(studentId, topicId, excludeIds, subTopic, confidence, chapter, level)
      : chapter
        ? getNextQuestionWithLadder(studentId, topicId, excludeIds, subTopic, confidence, chapter)
        : getNextQuestionWithLadder(studentId, topicId, excludeIds, subTopic, confidence);
    // The figures, narration and fixes (about 8 MB of JSON) load while the
    // database reads above are in flight, not before them (src/lib/figures/lazyLookup.ts).
    const [picked, { withVisual }] = await Promise.all([picking, loadLookupSoon()]);
    const { question: q, ladder, servedAgain } = picked;

    if (!q) {
      // A pinned level with nothing new left says so (`levelRunOut`), so the practice
      // screen can offer the next level up or Mixed instead of repeating questions.
      const levelRunOut = level !== null && picked.levelRunOut === true;
      return NextResponse.json(
        levelRunOut
          ? { error: 'No more questions available', levelRunOut: true, level }
          : { error: 'No more questions available' },
        { status: 404 },
      );
    }

    const stepByStep = parseUnknownArray(q.stepByStep, q.id);
    // correctAnswer is included: adaptive practice grades per-question on the
    // client for instant feedback, offline play, option highlighting, and the
    // post-answer reveal. The authoritative record (XP, progress, mastery) is
    // still re-graded server-side in /api/attempts, which never trusts the
    // client's isCorrect flag.
    // The figure and step pictures ride along: practice shows the solution after answering.
    const payload = withVisual({ ...q, stepByStep }, { withSolution: true });
    // `ladder` (where the child is in this topic: Warm-up → Build → Challenge →
    // Exam) is sent only for focused topic practice on a keyed grade; it was
    // worked out before this question is answered. Absent in every other case.
    // `chapterAllSeen` ("Pick a chapter" only): every question in the chapter has been
    // seen lately, so this one is served again. The practice screen tells the child once.
    // Absent otherwise; it changes nothing about grading, XP or mastery.
    const chapterAllSeen = chapter !== null && servedAgain === true;
    const withLadder = ladder ? { ...payload, ladder } : payload;
    return NextResponse.json(chapterAllSeen ? { ...withLadder, chapterAllSeen: true } : withLadder);
  } catch (err) {
    logError('[questions/next] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
