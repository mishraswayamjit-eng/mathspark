import { prisma } from '@/lib/db';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { checkRateLimit } from '@/lib/rateLimit';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { logError } from '@/lib/logger';
import { isLlmConfigured } from '@/lib/llm/client';
import type Anthropic from '@anthropic-ai/sdk';
import type { ChatScreenContext } from '@/lib/llm/guardrails';
import { buildTutorStablePrompt, buildTutorStudentPrompt, buildScreenNote } from '@/lib/llm/tutorPrompt';
import type { VerifiedScreenQuestion } from '@/lib/llm/tutorPrompt';
import { streamChat } from '@/lib/llm/complete';
import { checkAndIncrementUsage, refundUsage } from '@/lib/llm/usage';
import { AI_REST_MESSAGE } from '@/lib/llm/dailyCaps';
import type { LlmMessage } from '@/lib/llm/types';
import { PHOTO_NOTE } from '@/lib/chatPhotoNote';
import { withFixes } from '@/lib/questionFixes';
import { isQuestionInOpenTest } from '@/lib/openTest';

export const dynamic = 'force-dynamic';
// NOTE: maxDuration is ignored on Vercel Hobby (10s hard limit). Only effective on Pro+.
export const maxDuration = 60;

// How many of the most recent messages Sparky sees on each turn.
const HISTORY_WINDOW = 40;
// ...and at most this much text of them in all (roughly 12k tokens), newest kept.
const MAX_HISTORY_CHARS = 48_000;
// One long earlier reply is shortened to its start and end before it is sent again.
const MAX_HISTORY_MESSAGE_CHARS = 12_000;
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

/** An earlier message, shortened to its start and end when it is very long. */
function clipForHistory(text: string): string {
  if (text.length <= MAX_HISTORY_MESSAGE_CHARS) return text;
  const half = Math.floor(MAX_HISTORY_MESSAGE_CHARS / 2);
  return `${text.slice(0, half)}\n[…]\n${text.slice(text.length - half)}`;
}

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
async function loadScreenQuestion(studentId: string, questionId: string): Promise<ScreenQuestionLookup> {
  const [inOpenTest, row] = await Promise.all([
    isQuestionInOpenTest(studentId, questionId),
    prisma.question.findUnique({
      where: { id: questionId },
      select: {
        id: true, questionText: true, interactionType: true,
        option1: true, option2: true, option3: true, option4: true,
      },
    }),
  ]);
  if (inOpenTest) return { verified: null, inOpenTest: true };
  if (!row) return { verified: null, inOpenTest: false };
  const fixed = withFixes(row, { withSolution: false });
  const options = fixed.interactionType
    ? []
    : [fixed.option1, fixed.option2, fixed.option3, fixed.option4].filter((o) => typeof o === 'string' && o.trim() !== '');
  return { verified: { questionText: fixed.questionText, options }, inOpenTest: false };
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
      };
    }
  } catch (err) {
    if (err instanceof ValidationError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    return Response.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (typeof message !== 'string' || (!message.trim() && !imageBase64)) {
    return Response.json({ error: 'message required' }, { status: 400 });
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    return Response.json({ error: 'Message too long' }, { status: 400 });
  }
  // What the child said, as text. With a photo and no words, ask for the obvious thing.
  const typed = message.trim() || 'Here is a photo of my working. Can you check it and help me?';

  // Guard: the API key must exist before anything is counted or stored.
  if (!isLlmConfigured()) {
    logError('[chat] ANTHROPIC_API_KEY is not set');
    return Response.json({ error: 'AI tutor is not configured. Set ANTHROPIC_API_KEY in Vercel env vars.' }, { status: 503 });
  }

  // The day's messages (India-time day): the plan's limit or the daily cap,
  // whichever is lower. Reaching it is not a fault: the child gets a kind line.
  const usage = await checkAndIncrementUsage(studentId, 'chat');
  if (!usage.allowed) {
    return Response.json(
      { error: AI_REST_MESSAGE, reason: 'daily' },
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
      ? loadScreenQuestion(studentId, screenQuestionId)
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

  // Save user message
  await prisma.chatMessage.create({
    data: { sessionId: session.id, role: 'user', content: imageBase64 ? `${PHOTO_NOTE} ${typed}` : typed },
  });
  // Mark the session as just used, so "most recent session" in /api/chat/history
  // means the one last talked in, not the one last created.
  await prisma.conversationSession.update({
    where: { id: session.id },
    data: { updatedAt: new Date() },
  });

  // Build conversation history for Anthropic: the most recent messages, oldest
  // first. (They are loaded newest-first so a long chat keeps its LATEST turns;
  // loading oldest-first kept only the first 20 messages of a session forever,
  // so Sparky could not see the question it had just asked.)
  const recent = [...session.messages].reverse();
  const usable: LlmMessage[] = [];
  for (const m of recent) {
    const role: LlmMessage['role'] | null =
      m.role === 'assistant' ? 'assistant' : m.role === 'user' ? 'user' : null;
    if (!role) continue;
    if (role === 'assistant' && (m.content === ERROR_FALLBACK || m.content === EMPTY_FALLBACK)) continue;
    usable.push({ role, content: clipForHistory(m.content) });
  }
  // Keep the newest messages that fit the size cap, so one long chat cannot
  // make every turn huge (and costly).
  let start = usable.length;
  let total = 0;
  while (start > 0 && total + usable[start - 1].content.length <= MAX_HISTORY_CHARS) {
    total += usable[start - 1].content.length;
    start--;
  }
  const history: LlmMessage[] = [];
  for (let i = start; i < usable.length; i++) {
    // The API needs the conversation to open with the student.
    if (history.length === 0 && usable[i].role === 'assistant') continue;
    history.push(usable[i]);
  }

  // Earlier turns. The last one carries a cache point, so on the next turn the
  // conversation so far is read from the API's cache instead of afresh.
  const messages: Anthropic.MessageParam[] = history.map((m, i): Anthropic.MessageParam => (
    i === history.length - 1
      ? { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] }
      : { role: m.role, content: m.content }
  ));

  // What is on screen goes in this turn, ahead of the child's words, never in
  // the system prompt: the question comes from the bank when it could be looked
  // up, and the rest is marked as unverified. Nothing at all about a question
  // in a test the child is still sitting. The note is not stored with the message.
  const screenNote = screenQuestion.inOpenTest ? '' : buildScreenNote(screenContext, screenQuestion.verified);
  const turnText = screenNote ? `${screenNote}\n\n${typed}` : typed;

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
