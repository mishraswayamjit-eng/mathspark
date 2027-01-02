'use client';

import type { ReactNode } from 'react';
import ErrorScreen from './ErrorScreen';

// A request for a screen's content did not come back (network, server): the one kind
// state for it, "That didn't load. Let's try again." with a Try again button, so a failed
// fetch never looks like "no content" (audit S8). An empty list is still an EmptyState.
// The caller logs the failure with logError where it catches it.
//
//   {failed && <LoadFailed onRetry={load} />}                                   inside a page (inline card)
//   <LoadFailed layout="shell" header={<PageHeader … />} onRetry={load} />       the whole screen

export const LOAD_FAILED_TITLE = "That didn't load.";
export const LOAD_FAILED_LINE = "Let's try again.";

export default function LoadFailed({
  onRetry,
  layout = 'inline',
  header,
  children,
}: {
  onRetry: () => void;
  layout?: 'inline' | 'shell';
  header?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <ErrorScreen
      layout={layout}
      mood="kind"
      title={LOAD_FAILED_TITLE}
      line={LOAD_FAILED_LINE}
      action={{ label: 'Try again', onClick: onRetry }}
      header={header}
    >
      {children}
    </ErrorScreen>
  );
}
