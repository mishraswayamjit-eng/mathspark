// Placeholder while a screen's data arrives: soft blocks the shape of rows or
// cards, announced once to a screen reader. Never the word "Loading" as a title.

export interface LoadingStateProps {
  /** How many blocks. */
  rows?: number;
  /** `row` is 64px (a list), `card` is 112px (a dashboard). */
  shape?: 'row' | 'card';
  label?: string;
}

export default function LoadingState({ rows = 4, shape = 'row', label = 'Getting things ready' }: LoadingStateProps) {
  const height = shape === 'card' ? 'h-28' : 'h-16';
  const blocks: number[] = [];
  for (let i = 0; i < rows; i++) blocks.push(i);
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">{label}</span>
      {blocks.map((i) => (
        <div key={i} className={`${height} rounded-card border-2 border-line bg-card animate-pulse`} aria-hidden="true" />
      ))}
    </div>
  );
}
