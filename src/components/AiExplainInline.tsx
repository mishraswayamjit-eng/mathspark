'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Sparky from '@/components/Sparky';
import Button from '@/components/ui/Button';

interface AiExplainInlineProps {
  /** Streaming endpoint (POST, text/plain stream). */
  endpoint: string;
  /** JSON body sent to the endpoint. */
  body: Record<string, unknown>;
  /** Label for the trigger button. */
  buttonLabel: string;
  /** Small heading shown above the streamed text once started. */
  heading?: string;
  /** Start streaming automatically on mount (used by stuck-coach). */
  autoStart?: boolean;
  className?: string;
}

/**
 * Reusable inline streaming display for grounded AI explanations.
 * Shared by Feature 1 (stuck-coach) and Feature 3 (lesson re-explain).
 * Degrades gracefully: on any error it shows a friendly line and the trigger
 * stays available for a retry.
 */
export default function AiExplainInline({
  endpoint,
  body,
  buttonLabel,
  heading,
  autoStart = false,
  className = '',
}: AiExplainInlineProps) {
  const [text, setText] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const startedRef = useRef(false);

  const run = useCallback(async () => {
    if (startedRef.current) return;
    startedRef.current = true;
    setState('loading');
    setText('');
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok || !res.body) {
        // Let the child ask again: the "Try again" button below calls run().
        startedRef.current = false;
        setState('error');
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setText(acc);
      }
      setState('done');
    } catch {
      startedRef.current = false;
      setState('error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint]);

  useEffect(() => {
    if (autoStart) void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  if (state === 'idle') {
    return (
      <Button variant="secondary" full icon="chat" onClick={() => void run()} className={className}>
        {buttonLabel}
      </Button>
    );
  }

  return <AiExplainBody state={state} text={text} heading={heading} onRetry={() => void run()} className={className} />;
}

/**
 * The explanation once it has started (Notebook look: Sparky beside a note).
 * Exported so the developer story can draw each state without a request.
 */
export function AiExplainBody({
  state,
  text,
  heading,
  onRetry,
  className = '',
}: {
  state: 'loading' | 'done' | 'error';
  text: string;
  heading?: string;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <div className={`flex items-start gap-2 ${className}`}>
      <div className="shrink-0 pt-1">
        <Sparky mood={state === 'loading' ? 'thinking' : 'kind'} size={40} />
      </div>
      <div className="note flex-1 min-w-0 !pt-3">
        <p className="text-caption font-extrabold mb-1">
          {heading ?? 'Sparky explains'}
        </p>

        {state === 'error' ? (
          <>
            <p className="text-body text-ink font-semibold">
              I&apos;m having a little trouble right now! Please try again in a moment.
            </p>
            <Button variant="secondary" full icon="replay" onClick={onRetry} className="mt-3">
              Try again
            </Button>
          </>
        ) : (
          <p className="text-body text-ink font-semibold leading-snug whitespace-pre-wrap [overflow-wrap:anywhere]" aria-live="polite">
            {text}
            {state === 'loading' && <span className="inline-block w-1 h-4 bg-action motion-safe:animate-pulse ml-0.5 rounded align-middle" aria-hidden="true" />}
          </p>
        )}
      </div>
    </div>
  );
}
