'use client';

import { useEffect, type ReactNode } from 'react';
import type { SparkyMood } from '@/components/Sparky';
import { logError } from '@/lib/logger';
import { useErrorRetry } from '@/components/shell/useErrorRetry';
import Card from './Card';
import EmptyState from './EmptyState';
import type { GlyphValue } from './Glyph';

// The one error and not-found screen (every error.tsx and not-found.tsx except
// global-error.tsx, which must not depend on anything). Kind and plain: Sparky
// (or a drawn icon), one line, one way forward, on a pop card in a 460px column.
// The technical message goes to the log, never to the child.
//
//   <ErrorScreen error={error} reset={reset} logAs="[home] error boundary"
//                title="The home page hit a bump" line="Let's try again!" />      "Try again"
//   <ErrorScreen layout="screen" mood="surprised" title="Page not found"
//                action={{ label: 'Go home', href: '/home' }} />                  not-found (no hooks needed)
//   <ErrorScreen … header={<PageHeader title="Sparky's Cards" backHref="/practice" />} />
//   <ErrorScreen … layout="inline" icon="parent" />                               inside a frame of its own
//
// Layouts: `shell` (default) fills most of the app shell's content area;
// `screen` is for the root boundaries outside the shell (brings the paper and
// fills the screen); `inline` is the card alone (the dashed EmptyState), for a
// page frame such as the parent area's.

export interface ErrorScreenProps {
  title: string;
  line?: string;
  mood?: SparkyMood;
  /** A drawn icon instead of Sparky (grown-up screens). */
  icon?: GlyphValue;
  /** The boundary's error: logged under `logAs`, never shown. */
  error?: Error & { digest?: string };
  /** The log tag, for example "[home] error boundary". */
  logAs?: string;
  /** The boundary's reset: the action becomes "Try again" (refreshes the route, then resets). */
  reset?: () => void;
  /** An action other than "Try again" (not-found's "Go home"). Wins over `reset`. */
  action?: { label: string; href?: string; onClick?: () => void };
  layout?: 'shell' | 'screen' | 'inline';
  /** Above the card: the page's own header, so the child still knows where they are. */
  header?: ReactNode;
  /** Under the card: a second way out (a link back). */
  children?: ReactNode;
}

const NOOP = () => {};

export default function ErrorScreen({
  title,
  line,
  mood = 'kind',
  icon,
  error,
  logAs = '[error boundary]',
  reset,
  action,
  layout = 'shell',
  header,
  children,
}: ErrorScreenProps) {
  useEffect(() => {
    if (error) logError(logAs, error);
  }, [error, logAs]);
  const retry = useErrorRetry(reset ?? NOOP);
  const act = action ?? (reset ? { label: 'Try again', onClick: retry } : undefined);

  if (layout === 'inline') {
    return <EmptyState icon={icon} mood={mood} title={title} line={line} action={act} />;
  }

  const card = (
    <div className={`w-full max-w-[460px] ${children ? 'space-y-3' : ''}`}>
      <Card pop pad="lg">
        {/* With the page's own header above it, the title is a section heading;
            alone on the screen it is the page's heading. */}
        <EmptyState bare icon={icon} mood={mood} title={title} line={line} action={act} titleAs={header ? 'h2' : 'h1'} />
      </Card>
      {children}
    </div>
  );

  if (header) {
    return (
      <div className="pb-24 tab:pb-12">
        {header}
        <div className="px-4 pt-8 tab:px-0 tab:pt-6 flex justify-center">{card}</div>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center px-4 py-12 ${
        layout === 'screen' ? 'min-h-screen bg-paper' : 'min-h-[80vh]'
      }`}
    >
      {card}
    </div>
  );
}
