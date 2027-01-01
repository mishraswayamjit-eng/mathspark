import { NextResponse } from 'next/server';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { checkRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { teachFor } from '@/lib/teach/lookup';
import { isQuestionInOpenTest } from '@/lib/openTest';
import { addSpeechSigs } from '@/lib/speech/voiceSign';
import { prisma } from '@/lib/db';
import { livingGrades } from '@/lib/living/fromLesson';
import { livingLessonFor, livingServesNode } from '@/lib/living/registry';
import { livingPlan, livingSpokenLines, type LivingLessonData } from '@/lib/living/beats';
import type { TeachBeat } from '@/lib/teach/types';

/**
 * GET /api/teach/[questionId]
 *
 * The "Explain it to me" lesson for one question: `{ questionId, beats }`.
 * 404 when no lesson has been written for it.
 *
 * A lesson walks through the whole solution, so it is refused (403) while the
 * question is part of a mock test this student still has in progress.
 *
 * GET /api/teach/[questionId]?check=1
 *
 * The light version a screen uses to decide whether to offer the lesson:
 * `{ questionId, available }`, never the lesson itself. `available` is false
 * both when there is no lesson and when a test in progress holds it back.
 *
 * Lessons are written and checked offline. For a question in a chapter that a
 * Living Maths board covers (src/lib/living/registry.ts), the response also carries
 * `living`: the same lesson as a Living Maths scene, worked out by code from the
 * lesson's own working and re-checked against that board's truth rules before it
 * is sent. When anything about it does not fit, `living` is left out and the
 * ordinary lesson plays. Served only for the grades in LIVING_GRADES (default 5; a
 * Grade 4 topic borrows Grade 5 chapters' boards); switch every grade off with
 * LIVING_MATHS=off. No model is called,
 * and nothing here touches grading, XP or mastery.
 */

const OPTION_COLUMN: Record<string, 'option1' | 'option2' | 'option3' | 'option4'> = {
  A: 'option1', B: 'option2', C: 'option3', D: 'option4',
};

/** The Living Maths version of this lesson, when there is one. */
async function livingFor(questionId: string, beats: TeachBeat[]): Promise<LivingLessonData | null> {
  const grades = livingGrades();
  if (grades.length === 0) return null;
  const q = await prisma.question.findUnique({
    where: { id: questionId },
    select: { nodeId: true, option1: true, option2: true, option3: true, option4: true, correctAnswer: true },
  });
  if (!q || !q.nodeId || !livingServesNode(q.nodeId, grades)) return null;
  const column = OPTION_COLUMN[q.correctAnswer];
  if (!column) return null;
  return livingLessonFor(q.nodeId, questionId, beats, q[column], grades);
}
export async function GET(
  req: Request,
  { params }: { params: { questionId: string } },
) {
  const studentId = await getAuthenticatedStudentId();
  if (!studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // One check and one lesson per question, so this is generous for real use.
  if (!checkRateLimit(`teach:${studentId}`, 120, 60_000)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const questionId = typeof params.questionId === 'string' ? params.questionId : '';
  const checkOnly = new URL(req.url).searchParams.get('check') === '1';

  const lesson = questionId ? teachFor(questionId) : undefined;
  if (!lesson) {
    if (checkOnly) return NextResponse.json({ questionId, available: false });
    return NextResponse.json({ error: 'No lesson for this question' }, { status: 404 });
  }

  try {
    // Is this question sitting in a test the student is still doing? A test
    // that was left open and whose time ran out long ago no longer counts, so
    // walking away from a test does not hold its lessons back for good.
    const inOpenTest = await isQuestionInOpenTest(studentId, questionId);

    if (inOpenTest) {
      if (checkOnly) return NextResponse.json({ questionId, available: false });
      return NextResponse.json({ error: 'This question is part of a test in progress' }, { status: 403 });
    }

    if (checkOnly) return NextResponse.json({ questionId, available: true });
    // Signatures for the lines the teacher speaks, so the voice can use the
    // stored copy (src/lib/speech/voiceSign.ts).
    const spoken: string[] = [];
    for (let i = 0; i < lesson.beats.length; i++) {
      const b = lesson.beats[i];
      spoken.push(b.say);
      if (b.ask && b.ask.kind === 'choose') spoken.push(b.ask.ifNot);
    }
    // The Living Maths version, if this question has one. A problem making it
    // is logged and the ordinary lesson is sent on its own.
    let living: LivingLessonData | null = null;
    try {
      living = await livingFor(questionId, lesson.beats);
    } catch (err) {
      logError('[teach GET] living', err);
    }
    if (living) spoken.push(...livingSpokenLines(livingPlan(living)));
    const voiceSigs = addSpeechSigs({}, spoken);
    return NextResponse.json({ questionId, beats: lesson.beats, voiceSigs, ...(living ? { living } : {}) });
  } catch (err) {
    logError('[teach GET]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
