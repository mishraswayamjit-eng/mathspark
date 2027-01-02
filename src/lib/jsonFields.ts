/**
 * Safe parsers for Prisma fields that hold JSON as `String` columns.
 *
 * Several Student/Subscription/Question fields predate Prisma `Json` support
 * and are still typed `String @default("[]")` in `schema.prisma`. Until a
 * dedicated migration flips them to `Json`, every read site has to defensively
 * parse + validate the shape. This module centralises that work so a single
 * malformed row in the DB cannot crash a request path.
 *
 * The schema flip itself is a follow-up — see TODO comments on the relevant
 * fields in `prisma/schema.prisma`.
 */

import { logError } from '@/lib/logger';

/** Parse a JSON string into a `string[]`, returning `[]` on any failure. */
export function parseStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    return [];
  }
}

/**
 * Parse a JSON string into a `Record<string, boolean>` (feature flags),
 * returning `{}` on any failure or non-object payload.
 */
export function parseFeatureFlags(raw: string | null | undefined): Record<string, boolean> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'boolean') out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Parse a JSON string into an arbitrary `unknown[]` (e.g. `Question.stepByStep`).
 * Callers must narrow further before use.
 *
 * A stored value that is not a JSON list still gives `[]` (the child sees "no steps"),
 * but it is logged with `logError`, so a broken row is found instead of hiding. Pass
 * `questionId` when the value is a question's: only that id is logged, never child data.
 */
export function parseUnknownArray(raw: string | null | undefined, questionId?: string): unknown[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    logError(`[jsonFields] stored list is not a list${questionId ? ` (question ${questionId})` : ''}`);
    return [];
  } catch (err) {
    logError(`[jsonFields] stored list is not valid JSON${questionId ? ` (question ${questionId})` : ''}`, err);
    return [];
  }
}
