// Placeholder while a screen's data arrives: white blocks the shape of rows or
// cards, with soft bars where the picture and the words will be, announced
// once to a screen reader. Never the word "Loading" as a title. The pulse
// stops under prefers-reduced-motion.
//
//   <LoadingState />                      four 64px rows
//   <LoadingState rows={3} shape="card" label="Getting your progress ready" />

export interface LoadingStateProps {
  /** How many blocks. */
  rows?: number;
  /** `row` is 64px (a list), `card` is 112px (a dashboard). */
  shape?: 'row' | 'card';
  label?: string;
}

export default function LoadingState({ rows = 4, shape = 'row', label = 'Getting things ready' }: LoadingStateProps) {
  const blocks: number[] = [];
  for (let i = 0; i < rows; i++) blocks.push(i);
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">{label}</span>
      {blocks.map((i) =>
        shape === 'card' ? (
          <div
            key={i}
            className="h-28 rounded-card border-2 border-line bg-card p-4 space-y-3 motion-safe:animate-pulse"
            aria-hidden="true"
          >
            <div className="h-4 w-2/5 rounded-full bg-soft" />
            <div className="h-3 w-3/4 rounded-full bg-soft" />
            <div className="h-3 w-1/2 rounded-full bg-soft" />
          </div>
        ) : (
          <div
            key={i}
            className="h-16 rounded-card border-2 border-line bg-card px-4 flex items-center gap-3 motion-safe:animate-pulse"
            aria-hidden="true"
          >
            <div className="w-10 h-10 rounded-tile bg-soft shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-1/2 rounded-full bg-soft" />
              <div className="h-3 w-1/3 rounded-full bg-soft" />
            </div>
          </div>
        ),
      )}
    </div>
  );
}
