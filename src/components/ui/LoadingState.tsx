// Placeholder while a screen's data arrives: white blocks the shape of rows or
// cards (outlined in Notebook, soft-shadowed in Adventure), with soft bars where
// the picture and the words will be, announced once to a screen reader. Never
// the word "Loading" as a title. The pulse stops under prefers-reduced-motion.
//
//   <LoadingState />                      four 64px rows
//   <LoadingState rows={3} shape="card" label="Getting your progress ready" />
//   <LoadingState rows={1} shape="wide" />    a stage-sized block (a question card, a board)
//   <LoadingState rows={3} shape="panes" />   cards, with rows in a second pane from `tab`

export interface LoadingStateProps {
  /** How many blocks. */
  rows?: number;
  /**
   * `row` is 64px (a list), `card` is 112px (a dashboard), `wide` is a stage-sized
   * block (176px, 224px from `tab`), `panes` is `rows` cards with `rows` list rows
   * beside them from `tab` (one column on a phone: the rows are left out there).
   */
  shape?: 'row' | 'card' | 'wide' | 'panes';
  label?: string;
}

function Card() {
  return (
    <div className="h-28 rounded-card border-outline border-line bg-card shadow-card p-4 space-y-3 motion-safe:animate-pulse" aria-hidden="true">
      <div className="h-4 w-2/5 rounded-full bg-soft" />
      <div className="h-3 w-3/4 rounded-full bg-soft" />
      <div className="h-3 w-1/2 rounded-full bg-soft" />
    </div>
  );
}

function Row() {
  return (
    <div
      className="h-16 rounded-card border-outline border-line bg-card shadow-card px-4 flex items-center gap-3 motion-safe:animate-pulse"
      aria-hidden="true"
    >
      <div className="w-10 h-10 rounded-tile bg-soft shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-1/2 rounded-full bg-soft" />
        <div className="h-3 w-1/3 rounded-full bg-soft" />
      </div>
    </div>
  );
}

function Wide() {
  return (
    <div className="h-44 tab:h-56 rounded-card border-outline border-line bg-card shadow-card p-5 space-y-3 motion-safe:animate-pulse" aria-hidden="true">
      <div className="h-4 w-1/4 rounded-full bg-soft" />
      <div className="h-5 w-3/4 rounded-full bg-soft" />
      <div className="h-5 w-1/2 rounded-full bg-soft" />
    </div>
  );
}

export default function LoadingState({ rows = 4, shape = 'row', label = 'Getting things ready' }: LoadingStateProps) {
  const blocks: number[] = [];
  for (let i = 0; i < rows; i++) blocks.push(i);
  if (shape === 'panes') {
    return (
      <div role="status" aria-live="polite" className="grid grid-cols-1 gap-6 items-start tab:grid-cols-2 lap:gap-8">
        <span className="sr-only">{label}</span>
        <div className="space-y-3">{blocks.map((i) => <Card key={i} />)}</div>
        <div className="hidden tab:block space-y-3">{blocks.map((i) => <Row key={i} />)}</div>
      </div>
    );
  }
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">{label}</span>
      {blocks.map((i) => (shape === 'card' ? <Card key={i} /> : shape === 'wide' ? <Wide key={i} /> : <Row key={i} />))}
    </div>
  );
}
