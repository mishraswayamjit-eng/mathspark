import { prisma } from '@/lib/db';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { logError } from '@/lib/logger';
import { isLlmConfigured } from '@/lib/llm/client';
import type Anthropic from '@anthropic-ai/sdk';
import type { ChatScreenContext } from '@/lib/llm/guardrails';
import {
  buildTutorStablePrompt, buildTutorStudentPrompt, buildScreenNote, OPEN_TEST_NOTE, SAME_SCREEN_NOTE,
} from '@/lib/llm/tutorPrompt';
import type { VerifiedScreenQuestion } from '@/lib/llm/tutorPrompt';
import { streamChat } from '@/lib/llm/complete';
import { checkAndIncrementUsage, refundUsage } from '@/lib/llm/usage';
import { AI_MONTH_REST_CHAT_MESSAGE, AI_REST_MESSAGE } from '@/lib/llm/dailyCaps';
import type { LlmMessage } from '@/lib/llm/types';
import { PHOTO_NOTE } from '@/lib/chatPhotoNote';
import { storeWithScreenNote, withoutNoteMarkers } from '@/lib/chatScreenNote';
import { buildChatHistory, storedNoteQuestionIds } from '@/lib/llm/chatHistory';
import { withFixes } from '@/lib/questionFixes';
import { parseUnknownArray } from '@/lib/jsonFields';
import { isQuestionInOpenTest, openTestQuestionIds } from '@/lib/openTest';
import { SCREEN_LINES_MAX } from '@/lib/screenLinesMax';

export const dynamic = 'force-dynamic';
// NOTE: maxDuration is ignored on Vercel Hobby (10s hard limit). Only effective on Pro+.
export const maxDuration = 60;

// How many of the most recent messages Sparky sees on each turn (and at most
// MAX_HISTORY_CHARS of text of them: see src/lib/llm/chatHistory.ts).
const HISTORY_WINDOW = 40;
const MAX_QUESTION_ID_CHARS = 50;
// Room for the model's reasoning plus a full worked explanation. AI_CHAT_MAX_TOKENS
// (Vercel env) can only LOWER it, never below 1024; unset or not a number keeps 16000.
const MAX_REPLY_TOKENS = Math.min(16000, Math.max(1024, parseInt(process.env.AI_CHAT_MAX_TOKENS ?? '', 10) || 16000));
// Longest typed message we accept (a pasted word problem with working fits easily).
const MAX_MESSAGE_CHARS = 6000;
// A photo arrives as base64 in the JSON body; Vercel caps a request at ~4.5 MB.
const MAX_IMAGE_BASE64_CHARS = 4_000_000;
const IMAGE_TYPES = {
  'image/jpeg': 'image/jpeg',
  'image/png': 'image/png',
  'image/webp': 'image/webp',
} as const;
// Shown if the model declines or returns no text.
const EMPTY_FALLBACK = "Hmm, I couldn't put that one into words. 🤔 Could you ask me in a different way?";
// Shown when the model call fails. Never fed back to the model as if Sparky had said it.
const ERROR_FALLBACK = "I'm having a little trouble thinking right now! 🤔 Could you try again in a moment?";
// Added to the end of a reply that stopped part-way.
const CUT_OFF_NOTE = 'Oh, I got cut off before I finished! 🙈 Shall I carry on?';

interface ScreenQuestionLookup {
  verified: VerifiedScreenQuestion | null;
  inOpenTest: boolean;
}

/**
 * The question on the child's screen, read from the question bank (with any
 * corrections applied), so the model is never handed question text the browser
 * made up. `verified` is null when there is no such question, or when it is
 * part of a mock test the child is still sitting (`inOpenTest`: then nothing
 * about it goes to the model).
 */
async function loadScreenQuestion(studentId: string, questionId: string, answered: boolean): Promise<ScreenQuestionLookup> {
  const [inOpenTest, row] = await Promise.all([
    isQuestionInOpenTest(studentId, questionId),
    prisma.question.findUnique({
      where: { id: questionId },
      select: {
        id: true, questionText: true, interactionType: true,
        option1: true, option2: true, option3: true, option4: true,
        stepByStep: true,
      },
    }),
  ]);
  if (inOpenTest) return { verified: null, inOpenTest: true };
  if (!row) return { verified: null, inOpenTest: false };
  // Once the child has answered, the worked steps are on their screen: Sparky gets
  // the bank's steps (with corrections), never the browser's copy. Before, no steps.
  const { stepByStep, ...rest } = row;
  const parsed = answered ? parseUnknownArray(stepByStep, questionId) : [];
  const fixed = withFixes({ ...rest, stepByStep: parsed }, { withSolution: answered });
  const options = fixed.interactionType
    ? []
    : [fixed.option1, fixed.option2, fixed.option3, fixed.option4].filter((o) => typeof o === 'string' && o.trim() !== '');
  const steps = answered ? stepTexts(fixed.stepByStep) : [];
  return { verified: { questionText: fixed.questionText, options, steps }, inOpenTest: false };
}

/** The words (and maths) of each worked step, as plain lines. */
function stepTexts(steps: unknown): string[] {
  if (!Array.isArray(steps)) return [];
  const out: string[] = [];
  for (const s of steps) {
    if (!s || typeof s !== 'object') continue;
    const text = typeof (s as { text?: unknown }).text === 'string' ? (s as { text: string }).text.trim() : '';
    const latex = typeof (s as { latex?: unknown }).latex === 'string' ? (s as { latex: string }).latex.trim() : '';
    const line = [text, latex].filter(Boolean).join('  ');
    if (line) out.push(line);
  }
  return out;
}

// ── POST /api/chat ────────────────────────────────────────────────────────────

export async function POST(req: Request) {
  const studentId = await getAuthenticatedStudentId();
  if (!studentId) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Rate limit: 10 messages per minute per student
  if (!checkRateLimit(`chat:${studentId}`, 10, 60_000)) {
    // `reason` tells the app which limit this is: "rate" passes in a minute, "daily" lasts until tomorrow.
    return Response.json({ error: 'Slow down a bit! Try again in a moment.', reason: 'rate' }, { status: 429 });
  }

  let sessionId: string | undefined;
  let message: string;
  let mode: string;
  let screenContext: ChatScreenContext | undefined;
  let imageBase64: string | undefined;
  let imageType: keyof typeof IMAGE_TYPES | undefined;
  try {
    const parsed = validateBody<{
      message: string; sessionId?: string; mode?: string; context?: Record<string, unknown>;
      imageBase64?: string; imageType?: string;
    }>(
      await req.json(),
      {
        message: 'string', sessionId: 'string?', mode: 'string?', context: 'object?',
        imageBase64: 'string?', imageType: 'string?',
      },
    );
    if (parsed.imageBase64) {
      const type = parsed.imageType ?? '';
      if (!(type in IMAGE_TYPES) || parsed.imageBase64.length > MAX_IMAGE_BASE64_CHARS
        || !/^[A-Za-z0-9+/]+=*$/.test(parsed.imageBase64)) {
        return Response.json({ error: 'That photo could not be used. Try a smaller or clearer one.' }, { status: 400 });
      }
      imageBase64 = parsed.imageBase64;
      imageType = type as keyof typeof IMAGE_TYPES;
    }
    sessionId = parsed.sessionId;
    message = parsed.message;
    mode = parsed.mode ?? 'general';
    // Sanitise/narrow the optional screen context — string fields only, NO answer.
    if (parsed.context && typeof parsed.context === 'object') {
      const c = parsed.context;
      const qid = typeof c.questionId === 'string' ? c.questionId.trim() : '';
      screenContext = {
        questionId:   qid && qid.length <= MAX_QUESTION_ID_CHARS ? qid : undefined,
        screen:       typeof c.screen === 'string' ? c.screen : undefined,
        topicName:    typeof c.topicName === 'string' ? c.topicName : undefined,
        questionText: typeof c.questionText === 'string' ? c.questionText : undefined,
        options:      Array.isArray(c.options)
          ? c.options.filter((o): o is string => typeof o === 'string').slice(0, 6)
          : undefined,
        chosen:       typeof c.chosen === 'string' ? c.chosen : undefined,
        outcome:      c.outcome === 'right' || c.outcome === 'not yet' ? c.outcome : undefined,
        chapterName:  typeof c.chapterName === 'string' ? c.chapterName : undefined,
        lessonTitle:  typeof c.lessonTitle === 'string' ? c.lessonTitle : undefined,
        stepText:     typeof c.stepText === 'string' ? c.stepText : undefined,
        shownLines:   Array.isArray(c.shownLines)
          ? c.shownLines.filter((l): l is string => typeof l === 'string').slice(-SCREEN_LINES_MAX)
          : undefined,
      };
    }
  } catch (err) {
    if (err instanceof ValidationError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    return Response.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (typeof message !== 'string') {
    return Response.json({ error: 'message required' }, { status: 400 });
  }
  // The characters that mark the app's stored screen note never come from the child.
  const words = withoutNoteMarkers(message).trim();
  if (!words && !imageBase64) {
    return Response.json({ error: 'message required' }, { status: 400 });
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    return Response.json({ error: 'Message too long' }, { status: 400 });
  }
  // What the child said, as text. With a photo and no words, ask for the obvious thing.
  const typed = words || 'Here is a photo of my working. Can you check it and help me?';

  // Guard: the API key must exist before anything is counted or stored.
  if (!isLlmConfigured()) {
    logError('[chat] ANTHROPIC_API_KEY is not set');
    return Response.json({ error: 'AI tutor is not configured. Set ANTHROPIC_API_KEY in Vercel env vars.' }, { status: 503 });
  }

  // The day's messages (India-time day): the plan's limit or the daily cap,
  // whichever is lower. Reaching it is not a fault: the child gets a kind line.
  const usage = await checkAndIncrementUsage(studentId, 'chat');
  if (!usage.allowed) {
    // `reason` stays 'daily' for the app (it puts the composer away either
    // way); only the words differ when a plan's monthly allowance is used up.
    return Response.json(
      { error: usage.reason === 'monthly' ? AI_MONTH_REST_CHAT_MESSAGE : AI_REST_MESSAGE, reason: 'daily' },
      { status: 429 },
    );
  }

  // Load student + their progress context, and the question on screen from the bank
  const screenQuestionId = screenContext && screenContext.questionId ? screenContext.questionId : '';
  const [student, progress, screenQuestion] = await Promise.all([
    prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, name: true, grade: true },
    }),
    prisma.progress.findMany({
      where: { studentId },
      select: { topicId: true, mastery: true, attempted: true, correct: true, topic: { select: { name: true } } },
      orderBy: { updatedAt: 'desc' },
      take: 20,
    }),
    screenQuestionId
      ? loadScreenQuestion(studentId, screenQuestionId, !!(screenContext && screenContext.outcome))
      : Promise.resolve<ScreenQuestionLookup>({ verified: null, inOpenTest: false }),
  ]);

  if (!student) {
    return Response.json({ error: 'Student not found' }, { status: 404 });
  }

  // The child's practice record, so Sparky can recommend and pitch things properly.
  const progressLines = progress.map((p) => ({
    topicName: p.topic.name,
    mastery: p.mastery,
    attempted: p.attempted,
    correct: p.correct,
  }));

  // Get or create conversation session
  let session = sessionId
    ? await prisma.conversationSession.findUnique({
        where: { id: sessionId },
        include: { messages: { orderBy: { createdAt: 'desc' }, take: HISTORY_WINDOW } },
      })
    : null;

  // Ownership guard: never reuse a session owned by a different student. Without
  // this, a client passing someone else's sessionId would load the victim's
  // messages into the LLM context AND write new messages into their thread
  // (cross-child PII leak + tampering). Fall through to a fresh session, matching
  // the check in /api/chat/history.
  if (session && session.studentId !== studentId) {
    session = null;
  }

  if (!session) {
    session = await prisma.conversationSession.create({
      data: { studentId, mode },
      include: { messages: { orderBy: { createdAt: 'desc' }, take: HISTORY_WINDOW } },
    });
  }

  // What is on screen: the question comes from the bank when it could be looked
  // up, and the rest is marked as unverified. For a question in a test the child
  // is still sitting, only a note that a test is in progress (never the question).
  const screenNote = screenQuestion.inOpenTest ? '' : buildScreenNote(screenContext, screenQuestion.verified);

  // The earlier messages, oldest first. (They are loaded newest-first so a long
  // chat keeps its LATEST turns.) Notes stored with them name the question they
  // were about: any that is now part of an open test is not shown again.
  const recent = [...session.messages].reverse();
  const noteIds = storedNoteQuestionIds(recent);

  // Save the child's message, with the screen note in front of it (the browser
  // never gets the note back: see src/lib/chatScreenNote.ts), and mark the session
  // as just used, so "most recent session" in /api/chat/history means the one last
  // talked in, not the one last created.
  const shown = imageBase64 ? `${PHOTO_NOTE} ${typed}` : typed;
  const [heldBack] = await Promise.all([
    noteIds.length > 0 ? openTestQuestionIds(studentId, noteIds) : Promise.resolve(new Set<string>()),
    prisma.chatMessage.create({
      data: { sessionId: session.id, role: 'user', content: storeWithScreenNote(screenNote, screenQuestionId || null, shown) },
    }),
    prisma.conversationSession.update({
      where: { id: session.id },
      data: { updatedAt: new Date() },
    }),
  ]);

  const built = buildChatHistory(
    recent,
    heldBack,
    (m) => m.role === 'assistant' && (m.content === ERROR_FALLBACK || m.content === EMPTY_FALLBACK),
  );
  const history: LlmMessage[] = built.messages;

  // Earlier turns. The last one carries a cache point, so on the next turn the
  // conversation so far is read from the API's cache instead of afresh.
  const messages: Anthropic.MessageParam[] = history.map((m, i): Anthropic.MessageParam => (
    i === history.length - 1
      ? { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] }
      : { role: m.role, content: m.content }
  ));

  // What is on screen goes in this turn, ahead of the child's words, never in
  // the system prompt. When the last note in the history already says exactly
  // this, a one-line reminder is enough.
  const turnNote = screenQuestion.inOpenTest
    ? OPEN_TEST_NOTE
    : screenNote && screenNote === built.lastNote ? SAME_SCREEN_NOTE : screenNote;
  const turnText = turnNote ? `${turnNote}\n\n${typed}` : typed;

  // This turn: the child's words, with the photo in front of them when there is one.
  if (imageBase64 && imageType) {
    messages.push({
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: IMAGE_TYPES[imageType], data: imageBase64 } },
        { type: 'text', text: turnText },
      ],
    });
  } else {
    messages.push({ role: 'user', content: turnText });
  }

  const currentSessionId = session.id;

  const stream = streamChat(
    {
      model: 'chat',
      maxTokens: MAX_REPLY_TOKENS,
      system: [
        // Same for every student in a grade: cached by the API between turns.
        { type: 'text', text: buildTutorStablePrompt(student.grade), cache_control: { type: 'ephemeral' } },
        // Per student (name and practice record only): after the cache point so it never invalidates it.
        { type: 'text', text: buildTutorStudentPrompt(student.grade, student.name, progressLines) },
      ],
      messages,
    },
    {
      onErrorFallback: ERROR_FALLBACK,
      onEmptyFallback: EMPTY_FALLBACK,
      onCutOffNote: CUT_OFF_NOTE,
      onError: (err) => {
        const e = err as { status?: number; message?: string };
        logError(`[chat] Anthropic error: ${e.status} ${e.message}`, err);
      },
      onComplete: async (text, truncated) => {
        if (!text) return;
        // The call broke before a single word came through: that turn does not
        // count against the child's daily messages.
        if (text === ERROR_FALLBACK) {
          try {
            await refundUsage(studentId, 'chat');
          } catch (err) {
            logError('[chat] could not give the message back', err);
          }
        }
        await prisma.chatMessage.create({
          data: {
            sessionId: currentSessionId,
            role: 'assistant',
            content: text,
            truncated,
          },
        });
      },
    },
  );

  return new Response(stream, {
    headers: {
      'Content-Type':  'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Session-Id':  currentSessionId,
      'X-Remaining':   String(usage.remaining),
    },
  });
}
