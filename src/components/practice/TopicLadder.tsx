'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import type { LadderInfo } from '@/lib/practice/ladderTypes';
import { ladderWording } from '@/lib/pastPapers';
import { usePastPapersEnabled } from '@/components/pastPapers/PastPapersSetting';

interface TopicLadderProps {
  ladder: LadderInfo;
  /**
   * 'full' (default): the card with four spread-out steps and a line of words.
   * 'compact': one row for the strip under the practice header: four small
   * markers (their names beside them on wide screens) and, at the right, how
   * far through the current step the child is.
   */
  variant?: 'full' | 'compact';
}

/** What changed since the ladder we showed last, if anything worth saying. */
type Moment =
  | { kind: 'none' }
  | { kind: 'finished'; label: string; index: number }
  | { kind: 'refresher' };

const NO_MOMENT: Moment = { kind: 'none' };

/**
 * The topic's four steps as a small path, for the top of the practice screen:
 * Warm-up, Build, Challenge, Exam. Finished steps are ticked, the current one
 * is highlighted, and one line of words says how far through it the child is.
 * When a step has just been finished the line turns into a small cheer until
 * the next question arrives.
 *
 * It only shows what the server worked out; it decides nothing. Not
 * interactive. Nothing here starts hidden, and the one animation (a pop on the
 * newly ticked step) is scale-only and is switched off by the global
 * reduced-motion rule.
 */
export default function TopicLadder({ ladder: given, variant }: TopicLadderProps) {
  // With PAST_PAPERS_ENABLED off the last step is never called "Real exam" (src/lib/pastPapers.ts).
  const pastPapersOn = usePastPapersEnabled();
  const ladder = useMemo(() => ladderWording(given, pastPapersOn), [given, pastPapersOn]);
  const previous = useRef<LadderInfo | null>(null);
  const [moment, setMoment] = useState<Moment>(NO_MOMENT);

  useEffect(() => {
    const before = previous.current;
    previous.current = ladder;
    if (!before || before.topicLabel !== ladder.topicLabel) {
      setMoment(NO_MOMENT);
      return;
    }
    // The same ladder passed again (a re-render): leave the message as it is.
    if (
      before.current === ladder.current &&
      before.got === ladder.got &&
      before.needed === ladder.needed &&
      before.complete === ladder.complete
    ) {
      return;
    }
    const finishedStep = before.steps[before.current];
    if (finishedStep && !before.complete && (ladder.current > before.current || ladder.complete)) {
      setMoment({ kind: 'finished', label: finishedStep.label, index: before.current });
    } else if (ladder.current < before.current) {
      setMoment({ kind: 'refresher' });
    } else {
      setMoment(NO_MOMENT);
    }
  }, [ladder]);

  const steps = ladder.steps;
  // Ticked only once the child is past it. The server also marks "done" a step
  // the topic has no questions for (so the ladder skips it), and that step must
  // not show a tick before the child has got there.
  const isDone = (i: number): boolean => ladder.complete || (steps[i].done && i < ladder.current);
  const currentStep = steps[ladder.current];
  const currentLabel = currentStep ? currentStep.label : '';
  const left = Math.max(0, ladder.needed - ladder.got);

  let line: string;
  let cheer = false;
  if (ladder.complete) {
    line = 'You finished every step of ' + ladder.topicLabel + '!';
    cheer = true;
  } else if (moment.kind === 'finished') {
    line = moment.label + ' done! Next step: ' + currentLabel + '.';
    cheer = true;
  } else if (moment.kind === 'refresher') {
    line = 'Let’s practise ' + currentLabel + ' a little more. ' + left + ' right and you move up again.';
  } else if (ladder.got === 0) {
    line = 'Get ' + ladder.needed + ' right to finish ' + currentLabel + '.';
  } else {
    line = ladder.got + ' of ' + ladder.needed + ' right to finish ' + currentLabel + '.';
  }

  if (variant === 'compact') {
    // A moment worth saying (a step finished, a step back, everything done)
    // takes the right-hand side for one line; otherwise it is the plain count.
    const saying = ladder.complete || moment.kind !== 'none';
    const shortLine = moment.kind === 'refresher' && !ladder.complete
      ? 'A little more ' + currentLabel + ': ' + left + ' right to move up.'
      : line;
    return (
      <div
        role="group"
        aria-label={'Your steps in ' + ladder.topicLabel}
        className="w-full min-w-0 flex items-center gap-3"
      >
        <ol className="flex flex-shrink-0 items-center gap-1.5 lg:gap-4 list-none m-0 p-0">
          {steps.map((step, i) => {
            const isCurrent = i === ladder.current && !ladder.complete;
            const done = isDone(i);
            const justDone = moment.kind === 'finished' && moment.index === i;
            const dot = done
              ? 'bg-success border-success text-card'
              : isCurrent
                ? 'bg-action border-action text-card'
                : 'bg-soft border-line text-ink-muted';
            const status = done ? 'done' : isCurrent ? 'you are here' : 'coming up';
            return (
              <li
                key={step.id}
                className="flex items-center gap-1.5"
                aria-current={isCurrent ? 'step' : undefined}
              >
                <span
                  aria-hidden="true"
                  className={
                    'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border-2 text-caption leading-none ' +
                    dot +
                    (justDone ? ' animate-pop-in' : '')
                  }
                >
                  {done ? <Icon name="check" size={14} tone="none" /> : i + 1}
                </span>
                {/* The names sit beside the markers only where the strip is wide (the two-panel layout). */}
                <span
                  className={
                    'sr-only lg:not-sr-only lg:whitespace-nowrap lg:text-caption lg:leading-none ' +
                    (isCurrent ? 'lg:font-extrabold lg:text-ink' : 'lg:font-bold lg:text-ink-muted')
                  }
                >
                  {step.label}
                  <span className="sr-only">{', ' + status}</span>
                </span>
              </li>
            );
          })}
        </ol>
        <p
          aria-live="polite"
          title={saying ? shortLine : undefined}
          className="flex-1 min-w-0 truncate text-right text-caption leading-tight text-ink"
        >
          {saying ? (
            <>
              {cheer && <Icon name="star" size={16} tone="star" className="inline-block align-[-3px] mr-1" />}
              {shortLine}
            </>
          ) : (
            <>
              <span className="lg:hidden">{currentLabel + ' · '}</span>
              {ladder.got + ' of ' + ladder.needed}
              <span className="hidden lg:inline">{' right'}</span>
              <span className="sr-only lg:hidden">{' right'}</span>
            </>
          )}
        </p>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={'Your steps in ' + ladder.topicLabel}
      className="w-full min-w-0 bg-card border-outline border-line shadow-card rounded-card px-2 py-2"
    >
      <ol className="grid grid-cols-4 list-none m-0 p-0">
        {steps.map((step, i) => {
          const isCurrent = i === ladder.current && !ladder.complete;
          const done = isDone(i);
          const reached = ladder.complete || i <= ladder.current;
          const justDone = moment.kind === 'finished' && moment.index === i;
          const dot = done
            ? 'bg-success border-success text-card'
            : isCurrent
              ? 'bg-card border-action text-action'
              : 'bg-soft border-line text-ink-muted';
          const status = done ? 'done' : isCurrent ? 'you are here' : 'coming up';
          return (
            <li
              key={step.id}
              className="relative min-w-0 flex flex-col items-center"
              aria-current={isCurrent ? 'step' : undefined}
            >
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={'absolute top-3 left-0 right-1/2 h-0.5 -translate-y-1/2 ' + (reached ? 'bg-success' : 'bg-line')}
                />
              )}
              {i < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={
                    'absolute top-3 left-1/2 right-0 h-0.5 -translate-y-1/2 ' +
                    (ladder.complete || i < ladder.current ? 'bg-success' : 'bg-line')
                  }
                />
              )}
              <span
                aria-hidden="true"
                className={
                  'relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 text-caption leading-none ' +
                  dot +
                  (justDone ? ' animate-pop-in' : '')
                }
              >
                {done ? <Icon name="check" size={14} tone="none" /> : i + 1}
              </span>
              <span
                className={
                  'mt-1 block w-full truncate px-0.5 text-center text-caption leading-tight ' +
                  (isCurrent ? 'font-extrabold text-ink' : 'font-bold text-ink-muted')
                }
              >
                {step.label}
                <span className="sr-only">{', ' + status}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p aria-live="polite" className="mt-1.5 text-center text-label leading-snug text-ink">
        {cheer && <Icon name="star" size={16} tone="star" className="inline-block align-[-3px] mr-1" />}
        {line}
      </p>
    </div>
  );
}
