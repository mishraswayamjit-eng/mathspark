import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { logError } from '@/lib/logger';
import type { LlmFeature } from './types';

/**
 * Short fingerprint of the verified content an explanation is built from
 * (question text, options, misconception text, ...). Folded into the cache key
 * so that fixing a question in the bank makes the old explanation unreachable
 * and a fresh one is generated from the corrected content.
 */
export function contentFingerprint(parts: ReadonlyArray<string | null | undefined>): string {
  const joined = parts.map((p) => (typeof p === 'string' ? p : '')).join('\u0000');
  return crypto.createHash('sha256').update(joined).digest('hex').slice(0, 16);
}

/**
 * Deterministic cache key for an AiExplanation row. With a content fingerprint
 * the key changes whenever the source content does; without one it is the
 * original `feature|refId|variant|grade` key.
 */
export function explanationCacheKey(
  feature: LlmFeature,
  refId: string,
  variant: string,
  grade: number,
  fingerprint: string = '',
): string {
  const base = `${feature}|${refId}|${variant}|${grade}`;
  return crypto
    .createHash('sha256')
    .update(fingerprint ? `${base}|${fingerprint}` : base)
    .digest('hex');
}

export interface GetOrCreateExplanationArgs {
  feature: LlmFeature;
  refId: string;
  variant?: string;
  grade: number;
  /**
   * The verified content the explanation is grounded on. Its fingerprint is
   * part of the cache key, so a question-bank fix never serves a stale
   * explanation.
   */
  sourceContent?: ReadonlyArray<string | null | undefined>;
  /** Produces the content + the model id that generated it. */
  generate: () => Promise<{ content: string; model: string }>;
}

export interface ExplanationResult {
  content: string;
  cached: boolean;
}

/**
 * Generate-once / cache / reuse for grounded LLM deliverables.
 *
 * On a cache hit, increments `hitCount` and returns the stored content.
 * On a miss, calls `generate()`, persists the result, and returns it.
 * Returns `null` if generation fails (caller falls back to static content).
 */
export async function getOrCreateExplanation(
  args: GetOrCreateExplanationArgs,
): Promise<ExplanationResult | null> {
  const variant = args.variant ?? '';
  const fingerprint = args.sourceContent ? contentFingerprint(args.sourceContent) : '';
  const cacheKey = explanationCacheKey(args.feature, args.refId, variant, args.grade, fingerprint);

  // Cache lookup — a cache miss must never block the feature, so swallow read
  // errors and treat them as a miss.
  try {
    const existing = await prisma.aiExplanation.findUnique({ where: { cacheKey } });
    if (existing) {
      prisma.aiExplanation
        .update({ where: { cacheKey }, data: { hitCount: { increment: 1 } } })
        .catch((err) => logError('[llm.cache] hitCount increment failed', err));
      return { content: existing.content, cached: true };
    }
  } catch (err) {
    logError('[llm.cache] lookup failed', err);
  }

  let generated: { content: string; model: string };
  try {
    generated = await args.generate();
  } catch (err) {
    logError(`[llm.cache] generate failed for ${args.feature}:${args.refId}`, err);
    return null;
  }

  if (!generated.content.trim()) return null;

  // Persist. Use upsert to tolerate a race where two requests miss together.
  try {
    await prisma.aiExplanation.upsert({
      where: { cacheKey },
      create: {
        cacheKey,
        feature: args.feature,
        refId: args.refId,
        variant,
        grade: args.grade,
        content: generated.content,
        model: generated.model,
      },
      update: { hitCount: { increment: 1 } },
    });
  } catch (err) {
    logError('[llm.cache] persist failed', err);
  }

  return { content: generated.content, cached: false };
}
