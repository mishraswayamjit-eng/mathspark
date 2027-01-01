import { PrismaClient } from '@prisma/client';
import { isAiQuestionsServeEnabled, isAiTextbookServeEnabled } from './llm/featureFlags';
import { HELD_BACK_QUESTION_IDS } from './heldBack';

// Prevent multiple PrismaClient instances in development (Next.js hot-reload)
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error'] : [],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

/**
 * Shared Prisma `where` clause that excludes broken questions
 * (empty correctAnswer or empty options) and retired ones (no longer in the
 * question bank; kept only because recorded answers point at them), and the
 * questions held back until a person resolves them (src/lib/heldBack.ts: notes
 * that contradict the key, or two options the same).
 * Spread into any Question.findMany().
 *
 * The held-back ids sit under `AND` so that a caller's own `id` (`{ id: x, ...USABLE_QUESTION_FILTER }`)
 * is never overwritten by the spread. No caller may put its own top-level `AND` after the spread.
 */
export const USABLE_QUESTION_FILTER = {
  retired:       false,
  questionText:  { not: '' },
  correctAnswer: { not: '' },
  option1:       { not: '' },
  option2:       { not: '' },
  option3:       { not: '' },
  option4:       { not: '' },
  AND:           [{ id: { notIn: [...HELD_BACK_QUESTION_IDS] } }],
};

/**
 * Generated-content kill-switch. Spread into a Question `where` clause to exclude
 * generated sources unless their serve flag is on:
 *   - `ai_generated`  — excluded unless `AI_QUESTIONS_SERVE` (Feature 5b)
 *   - `ipm_textbook`  — excluded unless `AI_TEXTBOOK_SERVE` (textbook import)
 * Returns `{}` when both are enabled (nothing to exclude). Served rows are still
 * ranked below real sources by the adaptive picker and gated at mock call sites.
 */
export function aiSourceFilter(): { source?: { notIn: string[] } } {
  const excluded: string[] = [];
  if (!isAiQuestionsServeEnabled()) excluded.push('ai_generated');
  if (!isAiTextbookServeEnabled()) excluded.push('ipm_textbook');
  return excluded.length ? { source: { notIn: excluded } } : {};
}
