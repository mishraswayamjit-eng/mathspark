'use client';

// How far through a deck the child is (Notebook look): one pencil dot per
// card, inked indigo when done, the card on screen marked with the
// highlighter, the rest blank. Never right or wrong colours: the dots only say
// how far. A long deck shows a meter instead of more than 20 dots.

interface ProgressDotsProps {
  total: number;
  current: number;    // 0-indexed
  completed: number;  // how many are done
}

export default function ProgressDots({ total, current, completed }: ProgressDotsProps) {
  // Cap at 20 visible dots, show condensed version for large decks
  const maxDots = 20;
  const showCondensed = total > maxDots;

  if (showCondensed) {
    return (
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-caption font-bold text-ink tabular-nums">{completed}</span>
        <div className="ui-meter flex-1 min-w-[80px] h-3">
          <div
            className="h-full bg-action rounded-full transition-[width] duration-300"
            style={{ width: `${total > 0 ? (completed / total) * 100 : 0}%` }}
          />
        </div>
        <span className="text-caption font-bold text-ink-muted tabular-nums">{total}</span>
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-1.5 flex-wrap py-1"
      role="img"
      aria-label={`Card ${Math.min(current + 1, total)} of ${total}`}
    >
      {Array.from({ length: total }).map((_, i) => {
        const isDone = i < completed;
        const isCurrent = i === current;
        return (
          <span
            key={i}
            className={`rounded-full border-2 transition-[background-color,transform] duration-300 ${
              isDone
                ? 'w-3.5 h-3.5 bg-action border-[color:var(--fill-outline)]'
                : isCurrent
                ? 'w-4 h-4 bg-hl border-line-strong'
                : 'w-3.5 h-3.5 bg-card border-line'
            }`}
          />
        );
      })}
    </div>
  );
}
