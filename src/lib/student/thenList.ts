// The short "Then" list on Home: what to do after the one "Next up" card.
//
// Home gets suggestions from two places: the next-action rules (`getNextActions`)
// and the Brain Engine's daily plan. Shown side by side they offered a child the
// same topic twice. This folds them into one list. Pure: no database, no browser.

import type { NextAction } from '@/lib/brain/nextAction';
import type { IconName } from '@/components/ui/icons/paths';

/** Picture for each kind of next action. Also used by the "Next up" card. */
export const ACTION_EMOJI: Record<string, string> = {
  lesson: '📘',
  hands_on: '✋',
  explain: '💡',
  review: '🔁',
  flashcards: '🃏',
  drill: '🎯',
  strategy: '✨',
  mock: '📝',
  practice: '🚀',
};

const PLAN_EMOJI: Record<string, string> = {
  mock: '📝',
  explore: '🔍',
  flashcards: '🃏',
  practice: '🚀',
};

/**
 * Drawn icon for each kind of next action (Notebook look). Layout data only:
 * the rows and the "Next up" card draw it in place of the emoji above, which
 * is kept for anything that still reads it.
 */
export const ACTION_ICON: Record<string, IconName> = {
  lesson: 'book',
  hands_on: 'pencil-pad',
  explain: 'lightbulb',
  review: 'replay',
  flashcards: 'cards',
  drill: 'target',
  strategy: 'sparkle',
  mock: 'paper',
  practice: 'rocket',
};

const PLAN_ICON: Record<string, IconName> = {
  mock: 'paper',
  explore: 'search',
  flashcards: 'cards',
  practice: 'rocket',
};

/** Icon for a next action's kind, with the same fallback the emoji has. */
export function actionIcon(actionType: string): IconName {
  return ACTION_ICON[actionType] || 'star';
}

/** Icon for the Daily Challenge row. */
export const DAILY_CHALLENGE_ICON: IconName = 'target';

/** The Daily Challenge is always the last row of the list, so nothing else may point at it. */
export const DAILY_CHALLENGE_HREF = '/practice/daily';

/** How many rows the list holds before the Daily Challenge row. */
export const THEN_LIST_MAX = 3;

/** One row of today's plan, as Home prepares it (link already checked, reason already softened). */
export interface PlanRow {
  id: string;
  action: string;
  type: string;
  targetUrl: string;
  reason: string;
  estimatedMins: number;
  /** The topic-tree node the row is about, when it is about one. */
  topicId?: string;
}

/** What is needed to record that a suggested action was taken. */
export interface ThenRecord {
  actionType: NextAction['actionType'];
  ruleId: string;
  nodeId?: string;
  refId?: string;
}

export interface ThenItem {
  /** Stable for the day: the tick is stored against it. */
  id: string;
  title: string;
  reason: string;
  href: string;
  emoji: string;
  /** Drawn icon for the row (layout only; same choice as `emoji`). */
  icon: IconName;
  /** Topic the row is about, when known: the row shows that topic's sticker. */
  topicId?: string;
  /** 0 when not known. */
  minutes: number;
  /** Present for rows that came from the next-action rules. */
  record?: ThenRecord;
}

/** What the "Next up" card is already offering. */
export interface ThenPrimary {
  href: string;
  topicId?: string;
  /** `actionType` of a next action, when the card shows one. */
  kind?: string;
}

/** A link without its query string or a trailing slash, so two spellings of one page match. */
function pagePath(href: string): string {
  const cut = href.split('#')[0].split('?')[0];
  return cut.length > 1 && cut.charAt(cut.length - 1) === '/' ? cut.slice(0, -1) : cut;
}

/**
 * Kinds that mean the same thing to a child even when they are about no one
 * topic: two "take a test" rows, or two "open my cards" rows, are one too many.
 */
function generalKind(kind: string | undefined): string | null {
  if (kind === 'mock') return 'mock';
  if (kind === 'flashcards') return 'flashcards';
  return null;
}

/**
 * Up to `max` things to do after "Next up": the other next actions first (they
 * are picked from the child's latest practice), then today's plan. A row is
 * left out when it:
 *  - opens the same page as something already offered,
 *  - is about a topic already offered (one row per topic),
 *  - is a second test or a second set of cards, or
 *  - is the Daily Challenge, which has its own row at the end.
 */
export function buildThenList(
  primary: ThenPrimary | null,
  otherActions: NextAction[],
  plan: PlanRow[],
  max: number = THEN_LIST_MAX,
): ThenItem[] {
  const seenHref: Record<string, boolean> = {};
  const seenPath: Record<string, boolean> = {};
  const seenTopic: Record<string, boolean> = {};
  const seenKind: Record<string, boolean> = {};
  const seenId: Record<string, boolean> = {};

  function remember(href: string, topicId: string | undefined, kind: string | undefined): void {
    seenHref[href] = true;
    // A page with no topic of its own (the test page, the cards) is one place however it is linked.
    if (!topicId) seenPath[pagePath(href)] = true;
    if (topicId) seenTopic[topicId] = true;
    const general = generalKind(kind);
    if (general) seenKind[general] = true;
  }

  function isRepeat(href: string, topicId: string | undefined, kind: string | undefined): boolean {
    if (pagePath(href) === DAILY_CHALLENGE_HREF) return true;
    if (seenHref[href]) return true;
    if (!topicId && seenPath[pagePath(href)]) return true;
    if (topicId && seenTopic[topicId]) return true;
    const general = generalKind(kind);
    return general !== null && seenKind[general] === true;
  }

  if (primary) remember(primary.href, primary.topicId, primary.kind);

  const items: ThenItem[] = [];

  otherActions.forEach((a) => {
    if (items.length >= max || seenId[a.id]) return;
    if (isRepeat(a.href, a.nodeId, a.actionType)) return;
    remember(a.href, a.nodeId, a.actionType);
    seenId[a.id] = true;
    const record: ThenRecord = { actionType: a.actionType, ruleId: a.ruleId };
    if (a.nodeId) record.nodeId = a.nodeId;
    if (a.refId) record.refId = a.refId;
    const item: ThenItem = {
      id: a.id,
      title: a.title,
      reason: a.reason,
      href: a.href,
      emoji: ACTION_EMOJI[a.actionType] || '⭐',
      icon: actionIcon(a.actionType),
      minutes: typeof a.minutes === 'number' && a.minutes > 0 ? a.minutes : 0,
      record,
    };
    if (a.nodeId) item.topicId = a.nodeId;
    items.push(item);
  });

  plan.forEach((row) => {
    if (items.length >= max || seenId[row.id]) return;
    if (!row.action) return;
    if (isRepeat(row.targetUrl, row.topicId, row.type)) return;
    remember(row.targetUrl, row.topicId, row.type);
    seenId[row.id] = true;
    const item: ThenItem = {
      id: row.id,
      title: row.action,
      reason: row.reason,
      href: row.targetUrl,
      emoji: PLAN_EMOJI[row.type] || '🚀',
      icon: PLAN_ICON[row.type] || 'rocket',
      minutes: row.estimatedMins > 0 ? row.estimatedMins : 0,
    };
    if (row.topicId) item.topicId = row.topicId;
    items.push(item);
  });

  return items;
}
