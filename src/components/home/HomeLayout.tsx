import type { ReactNode } from 'react';

// Home's three layouts (design/looks/notebook/home.html), one set of markup.
// The real page and its skeleton both use this, so nothing jumps when the data
// arrives. CSS only (`tab` 700px, `lap` 1360px), no hooks.
//
//   Phone     one column: greeting, next up, stats (+ a cheer), Then, Sparky's note
//   Tablet    greeting across the top; left: next up, Then; right: stats, Sparky
//   Laptop    three areas: greeting and next up across two columns, then Then |
//             stats; Sparky's column down the right
//
// Each slot is rendered once. On a phone the two column wrappers are
// `display: contents`, so their slots join one flex column and `order` puts
// them in the phone order; on a laptop they are `contents` again and each slot
// is placed in the grid. Why not Panes: Panes stacks whole panes on a phone,
// and here the phone order interleaves the two columns (stats sit between next
// up and Then).

export interface HomeGridProps {
  greeting: ReactNode;
  next: ReactNode;
  stats: ReactNode;
  then: ReactNode;
  sparky: ReactNode;
  /** Laptop-only decoration. */
  doodle?: ReactNode;
}

export function HomeGrid({ greeting, next, stats, then, sparky, doodle }: HomeGridProps) {
  return (
    <div className="relative px-4 pt-5 pb-24 tab:px-0 tab:pt-7 tab:pb-12 lap:pt-9 max-w-[1240px]">
      {doodle}
      <div
        className={
          'flex flex-col gap-6 ' +
          'tab:grid tab:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] tab:items-start tab:gap-x-6 tab:gap-y-7 ' +
          'lap:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_340px] lap:grid-rows-[auto_auto_1fr] lap:gap-x-[30px] lap:gap-y-7'
        }
      >
        <div className="order-1 tab:order-none tab:col-span-2 lap:col-start-1 lap:col-end-3 lap:row-start-1 min-w-0">
          {greeting}
        </div>
        <div className="contents tab:flex tab:flex-col tab:gap-7 tab:min-w-0 lap:contents">
          <div className="order-2 tab:order-none lap:col-start-1 lap:col-end-3 lap:row-start-2 min-w-0">{next}</div>
          <div className="order-4 tab:order-none lap:col-start-1 lap:row-start-3 min-w-0">{then}</div>
        </div>
        <div className="contents tab:flex tab:flex-col tab:gap-6 tab:min-w-0 lap:contents">
          <div className="order-3 tab:order-none flex flex-col gap-4 lap:col-start-2 lap:row-start-3 min-w-0">
            {stats}
          </div>
          <div className="order-5 tab:order-none flex flex-col gap-5 lap:col-start-3 lap:row-start-1 lap:row-span-3 min-w-0">
            {sparky}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A pencil loop-and-arrow in the margin (home.html `.doodle`). Laptop only; decoration. */
export function HomeDoodle() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 70 60"
      width="70"
      height="60"
      className="hidden lap:block absolute top-6 right-[400px] text-ink-muted/40 pointer-events-none"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ filter: 'url(#rough)' }}
    >
      <path d="M8 40c8-22 20-30 30-22s-4 24-12 16 6-24 34-22" />
      <path d="m52 4 9 8-11 5" />
    </svg>
  );
}
