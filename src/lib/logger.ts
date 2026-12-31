/**
 * Structured error logging utility.
 * Currently outputs to console.error in a structured format.
 * TODO: Replace with Sentry SDK integration when ready:
 *   import * as Sentry from '@sentry/nextjs';
 *   Sentry.captureException(err, { extra: { context } });
 */
/**
 * One information line: `context` then the data as JSON (e.g.
 * `[llm/usage] {"feature":"chat",...}`), so it can be searched for in the logs.
 * Callers pass only what is safe to keep: never a child's name, id or words.
 */
export function logInfo(context: string, data: Record<string, string | number | boolean | null>): void {
  console.info(`${context} ${JSON.stringify(data)}`);
}

export function logError(context: string, err?: unknown): void {
  const timestamp = new Date().toISOString();
  const message = err === undefined ? '' : err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error ? err.stack : undefined;

  console.error(JSON.stringify({
    level: 'error',
    context,
    message,
    ...(stack ? { stack } : {}),
    timestamp,
  }));
}
