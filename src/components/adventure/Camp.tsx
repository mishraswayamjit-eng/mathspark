'use client';

import { useEffect, useState, type ComponentProps } from 'react';
import Sparky from '@/components/Sparky';
import WhatsNextSheet from '@/components/WhatsNextSheet';
import NextActionCard from '@/components/home/NextActionCard';
import ShareSheet from '@/components/ShareSheet';
import Button from '@/components/ui/Button';
import Note from '@/components/ui/Note';
import { WidePage } from '@/components/ui/PageColumn';
import { TOPIC_TREE } from '@/data/topicTree';
import { standingFor, toProgressData, type DashboardProgressSlice, type StandingNode } from '@/components/topics/topicStanding';
import { sessionScore } from '@/components/practice/helpLadder';
import { LEVEL_RUN_OUT_LINE } from '@/components/practice/StatusScreens';
import { dailyXpCapLine } from '@/lib/xpCapNote';
import { campLandmark, calmLandmarkLine, type CampLandmark } from '@/lib/adventure/landmark';
import { bandNoteKey, keepShownBand, readShownBand } from '@/lib/adventure/seen';
import { pathLabel, storyOfferLabel } from '@/lib/adventure/path';
import { QUEST_HEADINGS, campLine } from '@/lib/adventure/lines';
import type { SessionEndProps } from '@/components/practice/dressSlots';
import CampScene from './CampScene';
import { SparkMark } from './QuestArt';
import { prefersReducedMotion } from './questContext';
import s from './adventure.module.css';

// Camp: the end of an Adventure quest (design/adventure/mockups/camp.html). Same props
// and the same ways on as the Notebook end card (SessionEndScreen): the level offers
// (in story words with the plain term), Practise again, Another chapter, Back to Home,
// Share with Parents, and the same next-step card.
//
// Everything on it is true to the session:
//   - the trail recap is the session's graded first answers, in order;
//   - the XP counts up to the total the server credited (the daily cap line as Notebook);
//   - the lighthouse shows the topic's mastery band as MasteryDots does, read from the
//     progress the app already has (GET /api/dashboard, as the Learn and topic screens
//     read it). A NEW window lights only when that band is higher than the one this
//     device showed at camp last time (a note in localStorage, harmless to lose: with no
//     note there is no moment, never an invented one). Otherwise one calm, true line.
// No confetti: camp is a calm place.

type Actions = ComponentProps<typeof NextActionCard>['actions'];

/** The node camp reads the standing of: a topic-tree node, or a topic of its own (Grade 4). */
function standingNodeFor(topicId: string): StandingNode {
  const node = TOPIC_TREE.find((n) => n.id === topicId);
  return node ? { id: node.id, dbTopicId: node.dbTopicId, subTopicKey: node.subTopicKey } : { id: topicId, dbTopicId: topicId };
}

/** Counts up to `to` once (about a second). Under reduced motion it is `to` at once. */
function useCountUp(to: number): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion() || to <= 0) { setN(to); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 900);
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return n;
}

type Lighthouse = { state: 'loading' } | { state: 'ready'; landmark: CampLandmark | null; bandLabel: string };

export default function Camp({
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
  level,
}: SessionEndProps) {
  const [showShare, setShowShare] = useState(false);
  const score = sessionScore(results);
  const learned = score.total - score.correct;
  const capLine = dailyXpCapLine(xpCapped, totalXp);
  const shownXp = useCountUp(totalXp);
  const onJourney = !!whatsNextSuggestions && whatsNextSuggestions.length > 0;
  const initial = shareData && shareData.studentName ? shareData.studentName : '';

  // What to do next, as the Notebook card fetches it.
  const [nextActions, setNextActions] = useState<Actions | null>(null);
  useEffect(() => {
    let live = true;
    fetch('/api/recommendations')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { actions?: Actions } | null) => {
        if (live) setNextActions(data && Array.isArray(data.actions) ? data.actions : []);
      })
      .catch(() => {
        // The suggestion is an extra: without it the buttons below still lead on.
        if (live) setNextActions([]);
      });
    return () => { live = false; };
  }, []);
  const hasNextCard = !onJourney && nextActions !== null && nextActions.length > 0;

  // The lighthouse: the topic's band from the progress the app already reads.
  const [lighthouse, setLighthouse] = useState<Lighthouse>({ state: 'loading' });
  const childId = shareData ? shareData.studentId : '';
  useEffect(() => {
    let live = true;
    if (!topicId || !childId) {
      setLighthouse({ state: 'ready', landmark: null, bandLabel: '' });
      return () => { live = false; };
    }
    fetch('/api/dashboard', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: DashboardProgressSlice | null) => {
        if (!live) return;
        const standing = data ? standingFor(standingNodeFor(topicId), toProgressData(data)) : null;
        if (!standing) {
          setLighthouse({ state: 'ready', landmark: null, bandLabel: '' });
          return;
        }
        const key = bandNoteKey(childId, topicId);
        const landmark = campLandmark(standing.band.id, readShownBand(key));
        keepShownBand(key, standing.band.id);
        setLighthouse({ state: 'ready', landmark, bandLabel: standing.band.label });
      })
      .catch(() => {
        // The lighthouse is an extra: without the progress camp says the calm line.
        if (live) setLighthouse({ state: 'ready', landmark: null, bandLabel: '' });
      });
    return () => { live = false; };
  }, [topicId, childId]);

  const landmark = lighthouse.state === 'ready' ? lighthouse.landmark : null;
  const movedUp = !!landmark && landmark.movedUp;

  return (
    <WidePage className="min-h-screen px-4 pt-6 pb-[calc(24px_+_var(--shell-bottom,0px))] tab:px-0 tab:py-8 animate-fade-in">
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

      <div data-quest-camp="" className="mx-auto w-full max-w-[1180px] grid gap-5 tab:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] tab:gap-7 tab:items-start lap:gap-10">
        <div className="ui-card ui-card-pop p-5 tab:p-8 grid gap-4 overflow-hidden">
          {/* The camp at dusk, with Sparky by the fire */}
          <div className="relative -mx-5 -mt-5 h-[180px] tab:-mx-8 tab:-mt-8 tab:h-[230px]" aria-hidden="true">
            <CampScene
              windows={landmark ? landmark.windows : 0}
              newFrom={movedUp && landmark ? landmark.windowsBefore : undefined}
              initial={initial}
            />
            <div className="absolute left-[58%] bottom-1 -translate-x-1/2">
              <Sparky mood="cheering" size={76} />
            </div>
          </div>

          <div className="text-center space-y-1">
            <h1 className="font-display text-display text-ink">{QUEST_HEADINGS.campDone}</h1>
            {topicName ? <p className="text-label font-bold text-ink-muted">{topicName}</p> : null}
            {chapterName ? <p className="text-label font-bold text-ink-muted" data-testid="session-end-chapter">{chapterName}</p> : null}
            {levelName ? <p className="text-label font-bold text-ink-muted" data-testid="session-end-level">{pathLabel(level ?? null)}</p> : null}
            <p className="text-body font-bold text-ink">{campLine(score.correct, score.total)}</p>
          </div>

          {/* The trail recap: the session's graded first answers, in order */}
          <div className="grid gap-2">
            <ol className="flex flex-wrap justify-center gap-2" aria-label="Your trail today">
              {results.map((r, i) => (
                <li
                  key={`${r.questionId}-${i}`}
                  className={`w-9 h-6 rounded-[50%] border-2 border-b-4 ${r.wasCorrect ? 'bg-sparky border-sparky-edge' : 'bg-strong border-[color:color-mix(in_srgb,var(--color-strong)_62%,var(--color-ink))]'} ${s.land}`}
                  style={{ animationDelay: `${200 + i * 90}ms` }}
                >
                  <span className="sr-only">
                    Question {i + 1}: {r.wasCorrect ? 'right first time' : 'learned with Sparky'}
                  </span>
                </li>
              ))}
            </ol>
            <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-caption font-bold text-ink-muted" aria-hidden="true">
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-3 rounded-[50%] bg-sparky border-2 border-sparky-edge" /> Right first time</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-3 rounded-[50%] bg-strong border-2 border-[color:color-mix(in_srgb,var(--color-strong)_62%,var(--color-ink))]" /> Learned with Sparky</span>
            </p>
          </div>

          {/* What the child found on the way. On a phone that shows the floating Ask Sparky
              button, the row keeps the button's lane clear at its right (--shell-fab-lane,
              less the row's own 36px from the screen edge: the page's 16px and the card's
              20px), so the third tile never sits under it; 0 everywhere else. */}
          <div
            className="grid grid-cols-3 gap-2 text-center mr-[max(0px,calc(var(--shell-fab-lane,0px)_-_36px))]"
            role="group"
            aria-label="How this quest went"
            data-quest-tiles=""
          >
            <div className="rounded-tile bg-star-soft border-2 border-sparky-edge p-2.5">
              <p className="flex flex-wrap items-center justify-center gap-x-1 font-display text-heading text-star-ink">
                <SparkMark size={22} />
                <span aria-hidden="true">+{shownXp}</span>
                <span className="sr-only">+{totalXp}</span>
              </p>
              <p className="text-caption font-bold text-star-ink">XP earned</p>
            </div>
            <div className="rounded-tile bg-soft border-2 border-line p-2.5">
              <p className="font-display text-heading text-ink">{score.correct}/{score.total}</p>
              <p className="text-caption font-bold text-ink-muted">right first time</p>
            </div>
            <div className="rounded-tile bg-strong-soft border-2 border-line p-2.5">
              <p className="font-display text-heading text-ink">{learned}</p>
              <p className="text-caption font-bold text-ink-muted">learned with Sparky</p>
            </div>
          </div>
          {capLine ? (
            <p className="text-label font-bold text-ink-muted text-center" data-testid="session-end-xp-cap">{capLine}</p>
          ) : null}

          {/* The lighthouse: a new window only when the topic's band really moved up */}
          <div className="min-h-[72px]" aria-live="polite" data-quest-landmark={lighthouse.state === 'loading' ? 'loading' : movedUp ? 'moved' : 'calm'}>
            {lighthouse.state === 'loading' ? (
              <div className="h-[72px] rounded-tile bg-soft motion-safe:animate-pulse" aria-hidden="true" />
            ) : movedUp && landmark ? (
              <div className={`rounded-tile bg-star-soft border-2 border-sparky-edge p-3 ${s.rise}`}>
                <p className="font-display text-title text-star-ink">{QUEST_HEADINGS.windowLit}</p>
                <p className="text-label font-bold text-star-ink">
                  {topicName || 'This topic'} is now {lighthouse.state === 'ready' ? lighthouse.bandLabel : ''}. The lighthouse has {landmark.windows} of 5 windows lit.
                </p>
              </div>
            ) : (
              <p className="rounded-tile bg-soft p-3 text-label font-bold text-ink">
                {calmLandmarkLine(topicName || '', score.total)}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-5">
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
            {levelRunOut && levelOffers && onPickLevel
              ? levelOffers.map((offer) => (
                  <Button key={offer.level ?? 'mixed'} variant="secondary" full icon="practise" onClick={() => onPickLevel(offer)}>
                    {storyOfferLabel(offer)}
                  </Button>
                ))
              : null}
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
                    {storyOfferLabel(offer)}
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
