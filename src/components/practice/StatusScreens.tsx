'use client';

import { useEffect, useState } from 'react';
import Sparky from '@/components/Sparky';
import Confetti from '@/components/Confetti';
import WhatsNextSheet from '@/components/WhatsNextSheet';
import NextActionCard from '@/components/home/NextActionCard';
import ShareSheet from '@/components/ShareSheet';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Note from '@/components/ui/Note';
import EmptyState from '@/components/ui/EmptyState';
import Icon, { type IconName } from '@/components/ui/Icon';
import TopicSticker from '@/components/ui/TopicSticker';
import PlaceBanner from '@/components/look/PlaceBanner';
import { WidePage } from '@/components/ui/PageColumn';
import { topicClasses } from '@/data/topicColors';
import type { NextAction } from '@/lib/brain/nextAction';
import type { WhatsNextSuggestion } from '@/lib/whatsNext';
import type { QuestionResult } from './constants';
import { sessionEndLine, sessionScore } from './helpLadder';
import { dailyXpCapLine } from '@/lib/xpCapNote';
import type { LevelOffer, PracticeLevel } from '@/lib/practice/level';

// The full-screen moments of a practice session that are not a question:
// the start of the review round, the end of the session, and the screens for
// "nothing to practise here" and "this did not load".

export function ReviewIntroScreen({ count, onStart }: { count: number; onStart: () => void }) {
  return (
    <WidePage className="min-h-screen flex items-center justify-center px-4 py-8 tab:px-0">
      <div className="ui-card ui-card-pop w-full max-w-[600px] p-6 tab:p-10 flex flex-col items-center gap-6 text-center">
        <div className="animate-sparky-bounce">
          <Sparky mood="kind" size={120} />
        </div>
        <div className="space-y-2">
          <h2 className="font-display text-heading tab:text-display text-ink">
            Let&apos;s look at the tricky ones again!
          </h2>
          <p className="text-body text-ink-muted font-semibold">
            {count} question{count !== 1 ? 's' : ''} to go over. You&apos;ve got this!
          </p>
        </div>
        <div className="w-full max-w-sm">
          <Button full iconEnd="arrow-right" onClick={onStart}>
            Start
          </Button>
        </div>
      </div>
    </WidePage>
  );
}

/** The end card's topic name: `--raised` is 0 in Notebook (muted ink) and 1 in Adventure (the topic's deep colour). */
const END_TOPIC_COLOUR = {
  color: 'color-mix(in srgb, var(--t-deep, var(--color-ink-muted)) calc(var(--raised) * 100%), var(--color-ink-muted))',
} as const;

/** One figure of the session-end card. */
function Stat({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  return (
    <div className="flex-1 min-w-0 text-center px-1 grid justify-items-center gap-1">
      <Icon name={icon} size={30} tone={icon === 'star' ? 'star' : icon === 'streak' ? 'star' : 'action'} />
      <p className="font-display text-heading tab:text-display text-ink leading-tight">{value}</p>
      <p className="text-caption font-bold text-ink-muted">{label}</p>
    </div>
  );
}

/** What the end of a session shows (the Notebook end card and the Adventure camp take the same props). */
export interface SessionEndProps {
  /** The lesson's answers, in order (first answers only: the graded ones). */
  results: QuestionResult[];
  /** XP the server credited in this session. */
  totalXp: number;
  /** The day's XP cap held some of this session's XP back: say so kindly beside the XP. */
  xpCapped?: boolean;
  topicName?: string;
  /** The next steps of a concept journey, when the session was part of one. */
  whatsNextSuggestions?: WhatsNextSuggestion[];
  onPractiseAgain: () => void;
  homeHref?: string;
  /** Who and what to put on the card a child can send to a parent. Left out: no share button. */
  shareData?: {
    studentId: string;
    studentName: string;
    topicName: string;
    /** No longer drawn: the card shows the sticker for `topicId`. Kept so older callers still type-check. */
    topicEmoji?: string;
    /** Not used: the share sheet asks the server for the parent email on record. Kept so older callers still type-check. */
    parentEmail?: string;
  };
  /** The topic's id, for its sticker beside the title. */
  topicId?: string;
  /** The chapter the lesson kept to, when the child picked one ("Pick a chapter"). */
  chapterName?: string;
  /**
   * Every question in the picked chapter has been seen, so some came round again: a kind
   * note says so (once, here) and points at "Another chapter".
   */
  chapterAllSeen?: boolean;
  /** Back to the topic page's chapter list. Left out: no "Another chapter" button. */
  anotherChapterHref?: string;
  /** The level the lesson kept to, when the child picked one ("Pick a level"), e.g. "Hard". */
  levelName?: string;
  /** The picked level has no new questions left: a kind note says so. */
  levelRunOut?: boolean;
  /** Level changes to offer ("Try Hard next", "Back to Mixed"). Left out or empty: none. */
  levelOffers?: LevelOffer[];
  /** Starts practice at the chosen level (null is Mixed). */
  onPickLevel?: (offer: LevelOffer) => void;
  /** The level the lesson kept to (null or absent: Mixed). Drawn by the Adventure camp (story words); the Notebook card shows `levelName`. */
  level?: PracticeLevel | null;
}

/**
 * The one screen at the end of a session: the score, the XP earned, the best
 * run of right answers, one kind line, what to do next, and two ways on.
 */
export function SessionEndScreen({
  results,
  totalXp,
  xpCapped = false,
  topicName,
  whatsNextSuggestions,
  onPractiseAgain,
  homeHref = '/home',
  shareData,
  topicId,
  chapterName,
  chapterAllSeen = false,
  anotherChapterHref,
  levelName,
  levelRunOut = false,
  levelOffers,
  onPickLevel,
}: SessionEndProps) {
  const [showShare, setShowShare] = useState(false);
  const score = sessionScore(results);
  const line = sessionEndLine(score.correct, score.total);
  const capLine = dailyXpCapLine(xpCapped, totalXp);
  const onJourney = !!whatsNextSuggestions && whatsNextSuggestions.length > 0;

  // What to do next. null while it is being fetched; an empty list shows nothing extra.
  const [nextActions, setNextActions] = useState<NextAction[] | null>(null);
  useEffect(() => {
    let live = true;
    fetch('/api/recommendations')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { actions?: NextAction[] } | null) => {
        if (live) setNextActions(data && Array.isArray(data.actions) ? data.actions : []);
      })
      .catch(() => {
        // The suggestion is an extra: without it the two buttons below still lead on.
        if (live) setNextActions([]);
      });
    return () => { live = false; };
  }, []);

  const hasNextCard = !onJourney && nextActions !== null && nextActions.length > 0;

  // Phone: one column. From `tab`: the celebration on the left, what to do
  // next and the ways on at the right.
  return (
    <WidePage className="min-h-screen px-4 pt-6 pb-[calc(24px_+_var(--shell-bottom,0px))] tab:px-0 tab:py-8 animate-fade-in">
      <Confetti />

      {showShare && shareData && (
        <ShareSheet
          card={{ type: 'lesson', data: {
            studentName: shareData.studentName,
            topicName: shareData.topicName,
            topicId,
            correct: score.correct,
            total: score.total,
            xp: totalXp,
            date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
          }}}
          studentId={shareData.studentId}
          onClose={() => setShowShare(false)}
        />
      )}

      <div className="mx-auto w-full max-w-[1180px] grid gap-5 tab:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] tab:gap-7 tab:items-start lap:gap-10">
        <div className="ui-card ui-card-pop p-5 tab:p-8 grid justify-items-center gap-4 text-center">
          <PlaceBanner topic={topicId} className="-mx-5 -mt-5 w-[calc(100%+40px)] tab:-mx-8 tab:-mt-8 tab:w-[calc(100%+64px)]" />
          <div className="flex items-end gap-4">
            <div className="animate-sparky-dance">
              <Sparky mood="cheering" size={112} />
            </div>
            {topicId ? <TopicSticker topic={topicId} size="md" tilt="right" className="mb-2" /> : null}
          </div>

          <div className="space-y-1">
            <h1 className="font-display text-display text-ink">Lesson complete!</h1>
            {/* The topic's name: muted in Notebook, in the topic's deep colour in Adventure.
                A token cannot read the topic scope's --t-deep (it would resolve on the look's
                root), so the look's --raised switch (0 / 1) mixes the two here. */}
            {topicName ? (
              <p className={`text-label font-bold ${topicId ? topicClasses(topicId).scope : ''}`} style={END_TOPIC_COLOUR}>{topicName}</p>
            ) : null}
            {chapterName ? <p className="text-label font-bold text-ink-muted" data-testid="session-end-chapter">{chapterName}</p> : null}
            {levelName ? <p className="text-label font-bold text-ink-muted" data-testid="session-end-level">{levelName} questions</p> : null}
            <p className="text-body font-bold text-ink">{line}</p>
          </div>

          <Card className="w-full" aria-label="How this lesson went">
            <div className="flex items-start divide-x-2 divide-line">
              <Stat icon="target" value={`${score.correct}/${score.total}`} label="right first time" />
              <Stat icon="star" value={`+${totalXp}`} label="XP earned" />
              <Stat icon="streak" value={String(score.bestRun)} label="in a row" />
            </div>
            {capLine ? (
              <p className="mt-3 pt-3 border-t-2 border-line text-label font-bold text-ink-muted" data-testid="session-end-xp-cap">
                {capLine}
              </p>
            ) : null}
          </Card>
        </div>

        <div className="grid gap-5">
          {/* What to do next: its space is held while it loads, so nothing below jumps */}
          {onJourney ? (
            <div className="w-full">
              <WhatsNextSheet suggestions={whatsNextSuggestions} />
            </div>
          ) : nextActions === null ? (
            <div className="w-full min-h-[190px] rounded-card border-outline border-line bg-soft animate-pulse" aria-hidden="true" />
          ) : hasNextCard ? (
            <NextActionCard actions={nextActions} surface="session_end" />
          ) : null}

          {chapterAllSeen && anotherChapterHref ? (
            <Note sparky="kind" sparkySize={56} title="You've seen every question in this chapter!">
              <span data-testid="session-end-chapter-done">
                Brilliant work. If you practise it again, you&apos;ll meet ones you have tried before, which is
                great for remembering. Or pick another chapter to try something new.
              </span>
            </Note>
          ) : null}

          {levelRunOut && levelName ? (
            <Note sparky="kind" sparkySize={56} title={`You've done every ${levelName} question here for now!`}>
              <span data-testid="session-end-level-done">{LEVEL_RUN_OUT_LINE}</span>
            </Note>
          ) : null}

          <div className="w-full grid gap-3">
            {/* A level that has run out: its ways on come first. */}
            {levelRunOut && levelOffers && onPickLevel
              ? levelOffers.map((offer) => (
                  <Button key={offer.level ?? 'mixed'} variant="secondary" full icon="practise" onClick={() => onPickLevel(offer)}>
                    {offer.label}
                  </Button>
                ))
              : null}
            {/* The next-step card carries the screen's one main button when it is there. */}
            <Button variant={hasNextCard || onJourney ? 'secondary' : 'primary'} full icon="replay" onClick={onPractiseAgain}>
              Practise again
            </Button>
            {anotherChapterHref ? (
              <Button variant="secondary" full icon="book" href={anotherChapterHref}>
                Another chapter
              </Button>
            ) : null}
            {!levelRunOut && levelOffers && onPickLevel
              ? levelOffers.map((offer) => (
                  <Button key={offer.level ?? 'mixed'} variant="secondary" full icon="practise" onClick={() => onPickLevel(offer)}>
                    {offer.label}
                  </Button>
                ))
              : null}
            <Button variant="secondary" full icon="home" href={homeHref}>
              Back to Home
            </Button>
            {shareData ? (
              <Button variant="secondary" full icon="share" onClick={() => setShowShare(true)}>
                Share with Parents
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </WidePage>
  );
}

/** The kind line when a picked level has no new questions left (both screens say the same). */
export const LEVEL_RUN_OUT_LINE =
  "Brilliant work. There are no new ones at this level right now, so let's try another way to practise.";

/**
 * A picked level has no new questions left before the lesson could start ("Pick a
 * level"): say so kindly and offer the next level up or Mixed, never the same questions again.
 */
export function LevelRunOutScreen({
  levelName,
  offers,
  onPick,
}: {
  levelName: string;
  offers: LevelOffer[];
  onPick: (offer: LevelOffer) => void;
}) {
  return (
    <div className="flex flex-col justify-center min-h-screen px-4 gap-3 bg-paper" data-testid="level-run-out">
      <EmptyState mood="kind" title={`You've done every ${levelName} question here for now!`} line={LEVEL_RUN_OUT_LINE} />
      {offers.map((offer, i) => (
        <Button key={offer.level ?? 'mixed'} variant={i === 0 ? 'primary' : 'secondary'} full icon="practise" onClick={() => onPick(offer)}>
          {offer.label}
        </Button>
      ))}
      <Button variant="secondary" full href="/practice">
        Back to practice
      </Button>
    </div>
  );
}

/** This topic has no questions to practise yet: Sparky, one line, a way out. */
export function NoQuestionsScreen() {
  return (
    <div className="flex flex-col justify-center min-h-screen px-4 gap-3 bg-paper">
      <EmptyState
        mood="thinking"
        title="No questions here yet"
        line="Sparky is still getting this one ready. Let's pick another topic to practise!"
        action={{ label: 'Choose another topic', href: '/practice' }}
      />
      <Button variant="secondary" full href="/home">
        Back to Home
      </Button>
    </div>
  );
}

/** The lesson could not be loaded (no connection, a slow server). */
export function LoadTroubleScreen({ onTryAgain }: { onTryAgain: () => void }) {
  return (
    <div className="flex flex-col justify-center min-h-screen px-4 gap-3 bg-paper">
      <EmptyState
        mood="thinking"
        title="Your lesson didn't load"
        line="Check your internet, then let's try again."
        action={{ label: 'Try again', onClick: onTryAgain }}
      />
      <Button variant="secondary" full href="/practice">
        Back to practice
      </Button>
    </div>
  );
}
