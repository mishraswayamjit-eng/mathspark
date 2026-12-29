import type { CSSProperties, ReactNode } from 'react';

// Two or three columns for browsing pages (Home, Learn, Progress …), with named
// slots. Use inside <WidePage> (src/components/ui/PageColumn.tsx); in the 560px
// legacy column there is no room for panes.
//
//   Phone (under `tab`): one column, the slots stacked in `phoneOrder`
//     (default main, side, aside).
//   Tablet (from `tab`): the `tab` column template (default: two equal columns).
//     An `aside` goes on its own full-width row below (asideOnTab="below", the
//     default) or takes a column of its own (asideOnTab="column", when the `tab`
//     template has three columns).
//   Laptop (from `lap`): the `lap` template (default: two equal columns, or
//     `minmax(0,1.15fr) minmax(0,1fr) 340px` with an aside, as in home.html).
//
// Templates are CSS grid-template-columns values. Always use minmax(0, …) for
// flexible columns so long content cannot push a pane wider than the screen.
//
//   <Panes main={<Plan />} side={<Topics />} aside={<SparkyAndIpm />} />
//   <Panes main={<Path />} side={<StopDetail />} tab="minmax(0,1fr)" lap="minmax(0,1fr) 420px" />

type Slot = 'main' | 'side' | 'aside';

export interface PanesProps {
  main: ReactNode;
  side?: ReactNode;
  aside?: ReactNode;
  /** grid-template-columns from `tab` (700px). */
  tab?: string;
  /** grid-template-columns from `lap` (1360px). */
  lap?: string;
  /** Where the aside goes on a tablet: its own row under the others (default), or a column. */
  asideOnTab?: 'below' | 'column';
  /** Stacking order on a phone. Default: main, side, aside. */
  phoneOrder?: Slot[];
  className?: string;
}

const TWO = 'minmax(0,1fr) minmax(0,1fr)';
const THREE_LAP = 'minmax(0,1.15fr) minmax(0,1fr) 340px';
const ORDER = ['order-1', 'order-2', 'order-3'];

export default function Panes({
  main,
  side,
  aside,
  tab,
  lap,
  asideOnTab = 'below',
  phoneOrder = ['main', 'side', 'aside'],
  className = '',
}: PanesProps) {
  const hasSide = side !== undefined && side !== null;
  const hasAside = aside !== undefined && aside !== null;
  const columns = 1 + (hasSide ? 1 : 0) + (hasAside ? 1 : 0);

  const tabTemplate = tab ?? (columns === 1 ? 'minmax(0,1fr)' : TWO);
  const lapTemplate = lap ?? (columns === 3 ? THREE_LAP : columns === 2 ? TWO : 'minmax(0,1fr)');

  const style = { '--panes-tab': tabTemplate, '--panes-lap': lapTemplate } as CSSProperties;

  const order = (slot: Slot) => {
    const i = phoneOrder.indexOf(slot);
    return i === -1 ? '' : `${ORDER[i]} tab:order-none`;
  };

  return (
    <div
      className={`grid grid-cols-1 gap-6 items-start tab:grid-cols-[var(--panes-tab)] lap:grid-cols-[var(--panes-lap)] lap:gap-8 ${className}`}
      style={style}
    >
      <div data-pane="main" className={`min-w-0 ${order('main')}`}>{main}</div>
      {hasSide ? <div data-pane="side" className={`min-w-0 ${order('side')}`}>{side}</div> : null}
      {hasAside ? (
        <div
          data-pane="aside"
          className={`min-w-0 ${order('aside')} ${asideOnTab === 'below' ? 'tab:col-span-full lap:col-span-1' : ''}`}
        >
          {aside}
        </div>
      ) : null}
    </div>
  );
}
