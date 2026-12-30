import type { ReactNode } from 'react';

// The big maths area plus a side pane: practice, lessons, tests (practice.html,
// lesson.html). Layout only: the page draws the stage card and what is in it.
// Use inside <WidePage> (src/components/ui/PageColumn.tsx).
//
//   Phone (under `tab`): one column. `stage`, then `side` (Sparky, the working
//     pad, help), then `footer` last (the actions; usually an <ActionBar>, fixed
//     to the bottom, so its spacer ends the page and the help sits right under
//     the maths).
//   Tablet portrait (from `tab`): one column. `stage`, then `footer` under it,
//     then `side`.
//   From 1180px (tablet landscape and laptop): `side` moves beside the stage, a
//     360px column; from `lap` (1360px) 420px, and the stage is about 800px.
//     `footer` stays right under the stage card, however tall the side pane is
//     (the second row takes the slack).
//
// The 1180px step is the one layout switch that is not `tab` or `lap`: a tablet
// held sideways is 1180 wide and the mock-ups put the help beside the maths there,
// but not on a tablet held upright (820). It lives only in this file.
//
//   <Stage stage={<QuestionCard … />} side={<><WorkingPad /><SparkySays /></>}
//          footer={<ActionBar>…</ActionBar>} />

export interface StageProps {
  /** The maths: question, board, figure. */
  stage: ReactNode;
  /** Help beside or below: Sparky, the working pad, hints, narration. */
  side?: ReactNode;
  /** Actions under the stage (an ActionBar, or plain buttons). */
  footer?: ReactNode;
  /** `narrow`: a slimmer side pane (300px from 1180, 360px from 1360), for stages that need the width (lesson boards). */
  sideWidth?: 'default' | 'narrow';
  className?: string;
}

export default function Stage({ stage, side, footer, sideWidth = 'default', className = '' }: StageProps) {
  const hasSide = side !== undefined && side !== null;
  const hasFooter = footer !== undefined && footer !== null;

  return (
    <div
      className={`mx-auto w-full max-w-[1320px] grid grid-cols-1 gap-[18px] tab:gap-5 ${
        hasSide ? 'min-[1180px]:grid-rows-[auto_1fr]' : ''
      } ${
        hasSide
          ? sideWidth === 'narrow'
            ? 'min-[1180px]:grid-cols-[minmax(0,1fr)_300px] min-[1180px]:gap-5 min-[1180px]:items-start lap:grid-cols-[minmax(0,1fr)_360px] lap:gap-6'
            : 'min-[1180px]:grid-cols-[minmax(0,1fr)_360px] min-[1180px]:gap-[26px] min-[1180px]:items-start lap:grid-cols-[minmax(0,1fr)_420px] lap:gap-8'
          : ''
      } ${className}`}
    >
      <div data-stage="stage" className="min-w-0">{stage}</div>
      {hasFooter ? <div data-stage="footer" className="min-w-0 order-last tab:order-none min-[1180px]:col-start-1">{footer}</div> : null}
      {hasSide ? (
        <div
          data-stage="side"
          className="min-w-0 min-[1180px]:col-start-2 min-[1180px]:row-start-1 min-[1180px]:row-span-2"
        >
          {side}
        </div>
      ) : null}
    </div>
  );
}
