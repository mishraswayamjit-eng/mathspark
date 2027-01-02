'use client';

import KatexRenderer from '@/components/KatexRenderer';
import Icon from '@/components/ui/Icon';
import { optionLayout, bigOptionsGridCls } from '@/components/practice/optionLayout';
import type { AnswerKey } from '@/types';
import type { AnswerOptionsProps } from '@/components/practice/dressSlots';
import { useQuest } from './questContext';
import s from './adventure.module.css';

// The four answers of an Adventure question, as big stepping stones. Same props and the
// same buttons as the Notebook cards (McqOptions): the page's onAnswer, the same
// disabled rules, the letter in its own span. Only the drawing differs:
//   - the answer the child picked and got right turns gold and pops (a Challenge
//     stone pops a little bigger);
//   - the right answer shown after help is green, as everywhere in the app;
//   - a pick that was not right is marked gently ("Your first try"), never in words
//     that tell the child off, and settles with a small wobble.
// Under reduced motion nothing moves; the colours and labels say it all.

function hasLatex(text: string): boolean {
  return text.includes('\\');
}

export default function AnswerStones({ question, answered, selected, markedKey, stage, onAnswer }: AnswerOptionsProps) {
  const quest = useQuest();
  const options: Array<{ key: AnswerKey; text: string }> = [
    { key: 'A', text: question.option1 },
    { key: 'B', text: question.option2 },
    { key: 'C', text: question.option3 },
    { key: 'D', text: question.option4 },
  ];
  const layout = optionLayout(options.map((o) => o.text));
  const compactOptions = layout !== 'list';
  const bigOptions = stage && compactOptions;
  const correct = question.correctAnswer;
  // The first (graded) pick, when it was not the one now shown as `selected` (a second go).
  const firstPick = quest.firstPick;
  const pickedRight = answered && selected === correct;

  function stateOf(key: AnswerKey): 'open' | 'marked' | 'gold' | 'right' | 'tried' | 'quiet' {
    if (!answered) return key === markedKey ? 'marked' : 'open';
    if (key === correct) return pickedRight ? 'gold' : 'right';
    if (key === selected || key === firstPick) return 'tried';
    return 'quiet';
  }

  const STONE: Record<ReturnType<typeof stateOf>, string> = {
    open: 'bg-card border-line-strong text-ink ui-edge ui-press cursor-pointer hover:bg-action-soft',
    marked: 'bg-retry-soft border-dashed border-retry text-retry cursor-default',
    gold: 'bg-sparky border-sparky-edge text-ink ui-edge [--btn-edge:var(--color-sparky-gold-edge)]',
    right: 'bg-success-soft border-success text-success ui-edge [--btn-edge:var(--color-edge-right)]',
    tried: 'bg-retry-soft border-retry text-retry',
    quiet: 'bg-card border-line text-ink-muted',
  };

  const DISC: Record<ReturnType<typeof stateOf>, string> = {
    open: 'bg-action text-card',
    marked: 'bg-card text-retry border-2 border-retry',
    gold: 'bg-card text-ink',
    right: 'bg-success text-card',
    tried: 'bg-card text-retry border-2 border-retry',
    quiet: 'bg-soft text-ink-muted',
  };

  function motionOf(key: AnswerKey, state: ReturnType<typeof stateOf>): string {
    if (state === 'gold') return quest.challenge ? s.popBig : s.pop;
    if (state === 'tried' && key === selected) return s.settle;
    return '';
  }

  function tagOf(key: AnswerKey, state: ReturnType<typeof stateOf>): string | null {
    if (state === 'gold' || state === 'right') return 'Right answer';
    if (state === 'marked') return 'Your first try';
    if (state === 'tried') return key === firstPick ? 'Your first try' : 'Your second try';
    return null;
  }

  const size = bigOptions
    ? 'min-h-[76px] tab:min-h-[96px] lap:min-h-[108px] px-3 py-2.5 tab:px-4'
    : 'min-h-[64px] px-3.5 py-3';

  return (
    <div
      className={`grid ${bigOptions ? bigOptionsGridCls(layout) : compactOptions ? 'gap-3 sm:grid-cols-2' : 'gap-3'} ${stage ? 'pt-1' : ''}`}
      data-quest-stones=""
    >
      {options.map(({ key, text }) => {
        const state = stateOf(key);
        const tag = tagOf(key, state);
        return (
          <button
            key={key}
            type="button"
            disabled={answered || key === markedKey}
            onClick={() => onAnswer(key, key === correct)}
            data-stone-state={state}
            className={`relative w-full text-left rounded-[26px] border-2 border-b-[5px] flex items-center gap-3 ${size} transition-[transform,background-color,border-color] duration-150 ${STONE[state]} ${motionOf(key, state)}`}
          >
            <span
              className={`w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center text-label font-extrabold font-sans ${DISC[state]}`}
            >
              {state === 'gold' || state === 'right' ? <Icon name="check" size={22} /> : key}
            </span>
            <span
              className={
                bigOptions
                  ? 'flex-1 min-w-0 text-center pr-0 min-[400px]:pr-10 font-display font-semibold leading-tight text-heading tab:text-display lap:text-stage break-words'
                  : `flex-1 min-w-0 text-left font-bold leading-snug [overflow-wrap:anywhere] ${!stage ? 'text-body' : hasLatex(text) ? 'text-question tab:text-heading lap:text-display' : 'text-body tab:text-question'}`
              }
            >
              {hasLatex(text) ? <KatexRenderer latex={text} displayMode={false} /> : text}
            </span>
            {tag ? (
              <span className="absolute -top-3 right-3 pointer-events-none">
                <span
                  className={`inline-block rounded-full border-2 border-card px-2.5 py-0.5 text-caption font-extrabold ${
                    state === 'gold' || state === 'right' ? 'bg-success text-card' : 'bg-retry text-card'
                  }`}
                >
                  {tag}
                </span>
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
