'use client';

import { useEffect } from 'react';
import { publishScreenContext, clearScreenContext, type ScreenKind } from '@/lib/sparkyContext';

/**
 * Tells the Sparky chat which topic (and chapter) a browsing page is about, so a
 * child who asks "help me with this" from a topic page or a Learn page gets help on
 * that topic. Draws nothing. Topic and chapter names only: never anything about the child.
 */
export default function PublishScreen({
  screen,
  topicName,
  chapterName,
}: {
  screen: ScreenKind;
  topicName?: string;
  chapterName?: string;
}) {
  useEffect(() => {
    publishScreenContext({ screen, topicName: topicName || undefined, chapterName: chapterName || undefined });
    return () => clearScreenContext();
  }, [screen, topicName, chapterName]);
  return null;
}
