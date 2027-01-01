import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { logError } from '@/lib/logger';
import { isLlmConfigured } from '@/lib/llm/client';
import { complete } from '@/lib/llm/complete';
import { kidSafeRules, gradeDescriptor } from '@/lib/llm/guardrails';
import { buildGroundedUserPrompt } from '@/lib/llm/grounding';
import { getOrCreateExplanation } from '@/lib/llm/cache';
import { MODELS } from '@/lib/llm/models';
import { isQuestionInOpenTest } from '@/lib/openTest';
import { kindNote } from '@/lib/kindNote';
import { takeHelpUse } from '@/lib/billing/childMeters';
import { entitlementsForStudent } from '@/lib/billing/loadEntitlements';
import type { AnswerKey } from '@/types';

export const dynamic = 'force-dynamic';

/**
 * POST /api/ai/misconception
 * Body: { questionId, selected }
 *
 * Returns a warm 1–2 line personalized nudge that re-expresses the verified
 * `misconception{X}` text for the option the child chose. Cache-first. Returns
 * `{ nudge: null }` on any failure so the client falls back to the static box.
 */
export async function POST(req: Request) {
  const studentId = await getAuthenticatedStudentId();
  if (!studentId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!checkRateLimit(`ai-misconception:${studentId}`, 20, 60_000)) {
    return NextResponse.json({ nudge: null }, { status: 200 });
  }

  let questionId: string;
  let selected: AnswerKey;
  try {
    const parsed = validateBody<{ questionId: string; selected: string }>(
      await req.json(),
      { questionId: 'string', selected: 'string' },
    );
    questionId = parsed.questionId;
    if (!['A', 'B', 'C', 'D'].includes(parsed.selected)) {
      return NextResponse.json({ error: 'selected must be A|B|C|D' }, { status: 400 });
    }
    selected = parsed.selected as AnswerKey;
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  // If the key is missing, tell the client to use the static floor immediately.
  if (!isLlmConfigured()) {
    return NextResponse.json({ nudge: null });
  }

  const [student, question, inOpenTest] = await Promise.all([
    prisma.student.findUnique({ where: { id: studentId }, select: { grade: true } }),
    prisma.question.findUnique({
      where: { id: questionId },
      select: {
        questionText: true,
        option1: true,
        option2: true,
        option3: true,
        option4: true,
        correctAnswer: true,
        misconceptionA: true,
        misconceptionB: true,
        misconceptionC: true,
        misconceptionD: true,
      },
    }),
    // A nudge tells the child their choice was not the right one, so none is
    // given for a question in a test they are still sitting. The reply is the
    // same as "no nudge for this option", so it gives nothing away.
    isQuestionInOpenTest(studentId, questionId),
  ]);

  if (!student || !question || inOpenTest) {
    return NextResponse.json({ nudge: null });
  }

  const misconceptionMap: Record<AnswerKey, string> = {
    A: question.misconceptionA,
    B: question.misconceptionB,
    C: question.misconceptionC,
    D: question.misconceptionD,
  };
  // The nudge is shown beside the answer ("More help" after it is revealed), so
  // the note is gated as revealed. A note the gate hides is not shown on screen
  // either, so there is nothing to re-word: the client shows no note at all.
  const verifiedMisconception = kindNote(misconceptionMap[selected], { revealed: true });

  // No verified misconception text → nothing to ground on; use static floor.
  if (!verifiedMisconception) {
    return NextResponse.json({ nudge: null });
  }

  const grade = student.grade;

  const result = await getOrCreateExplanation({
    feature: 'misconception',
    refId: questionId,
    variant: selected,
    grade,
    // Fixing the question, its options or this note in the bank makes a new nudge.
    sourceContent: [
      question.questionText,
      question.option1,
      question.option2,
      question.option3,
      question.option4,
      question.correctAnswer,
      verifiedMisconception,
    ],
    generate: async () => {
      // Daily cap per child, counted only when the model would be called (a
      // cached nudge is free). Past it, generation is skipped and the client
      // shows the verified note, as when the model is unavailable.
      if (!(await takeHelpUse('misconception', studentId, await entitlementsForStudent(studentId)))) {
        throw new Error('daily misconception-nudge cap reached');
      }
      const system = `You are Sparky, a warm math tutor for a ${gradeDescriptor(grade)}. A student just picked a wrong answer. Turn the "common mistake" note below into ONE or TWO short, warm sentences that gently help them see WHERE their thinking slipped — without ever stating the correct answer.

${kidSafeRules(grade)}

Keep it to 2 sentences max. Do not include the correct answer or a full solution.`;

      const userPrompt = buildGroundedUserPrompt({
        task: 'Rewrite the common-mistake note as a warm 1–2 line nudge for the child.',
        questionText: question.questionText,
        context: `Common mistake for the option they chose: ${verifiedMisconception}`,
        withholdFinalAnswer: true,
      });

      const { text } = await complete({
        feature: 'misconception',
        model: 'sonnet',
        maxTokens: 120,
        system,
        messages: [{ role: 'user', content: userPrompt }],
      });

      return { content: text.trim(), model: MODELS.sonnet };
    },
  });

  // The model's wording goes through the same gate; if it fails, the client keeps the verified note.
  const nudge = result ? kindNote(result.content, { revealed: true }) : null;
  if (!result || !nudge) {
    return NextResponse.json({ nudge: null });
  }

  return NextResponse.json({ nudge, cached: result.cached });
}
