/**
 * Feature 5c — LLM plan narration.
 *
 * The NUMBERS and the ORDER come from the deterministic Brain Engine (topic
 * priorities ranked by src/lib/brain/topicScore.ts, each with a reason built
 * from the child's own numbers). The LLM may only re-word those reasons into one
 * or two warm sentences. Enforced here, not trusted to the prompt:
 *   - order: `orderedTopicIds` is always the engine's order; whatever order the
 *     model returns is ignored (and Home never reorders by it: homeView.ts);
 *   - facts: a narration holding any number that is not in the verified input
 *     (`hasOnlyGivenNumbers`) is thrown away for the engine's own top reason;
 *   - papers: a narration that names exam papers (`mentionsPapers`) is thrown
 *     away the same way. The reasons never cite past papers (topicScore.ts),
 *     and the prompt says not to either.
 *
 * Gated by AI_SURFACE_ENABLED. On any failure it returns a deterministic plan
 * built straight from the Brain Engine signals (static floor).
 */

import { complete } from './complete';
import { gradeDescriptor, kidSafeRules } from './guardrails';
import { MODELS } from './models';

interface PriorityInput {
  /**
   * The topic-tree node id (e.g. `gr5_fractions`), unique per topic. NOT the
   * database topic id: keyed grades share one ("grade5") across all their
   * sub-topics, so keying on it collapsed a whole grade into a single topic.
   */
  topicId: string;
  topicName: string;
  priority: number;
  reason: string;
}

interface ReadinessInput {
  score: number;
  daysUntilExam: number | null;
  trend: 'improving' | 'stable' | 'declining';
}

export interface SurfaceInput {
  grade: number;
  studentName?: string;
  priorities: PriorityInput[];
  readiness: ReadinessInput | null;
  /** First few daily-plan action labels, for narration context only. */
  planActions: string[];
}

export interface SurfacePlan {
  headline: string;
  narration: string;
  /**
   * Topic-tree node ids (`TopicPriority.topicId`) in the recommended
   * presentation order. Plans stored before this change hold database topic
   * ids instead; a reader that finds no match should keep the engine's order.
   */
  orderedTopicIds: string[];
  focusTopicId: string | null;
  generatedBy: 'llm' | 'static';
  generatedAt: string;
}

/**
 * True when every number in `text` (digits, as written) also appears in
 * `source`. A narration that brings in a number of its own is not shown.
 */
export function hasOnlyGivenNumbers(text: string, source: string): boolean {
  const given: Record<string, boolean> = {};
  const inSource = source.match(/\d+(?:\.\d+)?/g) || [];
  for (let i = 0; i < inSource.length; i++) given[inSource[i]] = true;
  const inText = text.match(/\d+(?:\.\d+)?/g) || [];
  for (let i = 0; i < inText.length; i++) if (!given[inText[i]]) return false;
  return true;
}

/**
 * True when `text` talks about exam papers ("past papers", "the last 10 IPM
 * papers"). The app has no rights to the papers, so no narration names them,
 * however they are counted; such a narration is not shown.
 */
export function mentionsPapers(text: string): boolean {
  return /\bpapers?\b/i.test(text);
}

/** Deterministic fallback: the Brain Engine's order and its own top reason. */
export function staticSurfacePlan(input: SurfaceInput): SurfacePlan {
  // Already in the engine's order (exam topics first, then score): kept as given.
  const ordered = input.priorities.map((p) => p.topicId);
  return {
    headline: input.studentName ? `Let's learn, ${input.studentName}!` : "Let's learn!",
    narration:
      input.priorities[0]?.reason ??
      'Keep practising a little every day to build your skills!',
    orderedTopicIds: ordered,
    focusTopicId: ordered[0] ?? null,
    generatedBy: 'static',
    generatedAt: new Date().toISOString(),
  };
}

function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('No JSON object in response');
  return JSON.parse(text.slice(start, end + 1));
}

/**
 * Produce the narration. The LLM receives ONLY verified Brain Engine reasons
 * and may only re-word them: the order is fixed, and a narration with a number
 * that was not given falls back to the engine's own top reason.
 */
export async function generateSurfacePlan(input: SurfaceInput): Promise<SurfacePlan> {
  if (input.priorities.length === 0) return staticSurfacePlan(input);

  const prioritiesBlock = input.priorities
    .map(
      (p) =>
        `- ${p.topicName}: ${p.reason}`,
    )
    .join('\n');

  const readinessBlock = input.readiness
    ? `Exam readiness score: ${input.readiness.score}/100; trend: ${input.readiness.trend}; days until exam: ${input.readiness.daysUntilExam ?? 'not set'}.`
    : 'Exam readiness: not available.';

  const system = `You are Sparky, a warm learning coach for a ${gradeDescriptor(input.grade)}. You are given the student's VERIFIED analytics from our deterministic engine. The topics are already in the right order and each has a verified reason. Your ONLY job is to write a short, warm narration that re-words the first one or two reasons for a child. You must NOT change the order, invent topics, numbers, dates or facts, or add any claim that is not in a given reason.

Never mention past papers, previous years' papers, exam papers, how many papers a topic came up in, or any year. If a reason says a topic is big in IPM-style exams, you may say it matters in IPM-style exams, and nothing more.

${kidSafeRules(input.grade)}

Return ONLY a JSON object:
{
  "headline": string,            // <= 6 words, encouraging
  "narration": string            // 1-2 warm sentences re-wording the given reasons
}`;

  const userPrompt = `Student: ${input.studentName ?? 'the student'}\n\nTOP FOCUS TOPICS (verified, in order, best first):\n${prioritiesBlock}\n\n${readinessBlock}\n\nToday's suggested actions: ${input.planActions.join('; ') || 'none'}\n\nNarrate the first one or two reasons warmly, without changing any fact.`;

  try {
    const { text } = await complete({
      feature: 'surface',
      model: 'sonnet',
      maxTokens: 300,
      system,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const parsed = extractJson(text) as {
      headline?: unknown;
      narration?: unknown;
    };

    // Everything the model was given: its words may only use these numbers.
    const verified = `${input.studentName ?? ''}\n${prioritiesBlock}\n${readinessBlock}\n${input.planActions.join('\n')}`;
    const fallback = staticSurfacePlan(input);
    const headline =
      typeof parsed.headline === 'string' && parsed.headline.trim() &&
      hasOnlyGivenNumbers(parsed.headline, verified) && !mentionsPapers(parsed.headline)
        ? parsed.headline.trim()
        : fallback.headline;
    const narration =
      typeof parsed.narration === 'string' && parsed.narration.trim() &&
      hasOnlyGivenNumbers(parsed.narration, verified) && !mentionsPapers(parsed.narration)
        ? parsed.narration.trim()
        : fallback.narration;

    // The order is the engine's, always: the model is not asked for one, and
    // anything it returns as an order is ignored.
    const orderedTopicIds = fallback.orderedTopicIds;

    return {
      headline,
      narration,
      orderedTopicIds,
      focusTopicId: orderedTopicIds[0] ?? null,
      generatedBy: 'llm',
      generatedAt: new Date().toISOString(),
    };
  } catch {
    return staticSurfacePlan(input);
  }
}
