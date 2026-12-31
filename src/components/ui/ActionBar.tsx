import type { ReactNode } from 'react';

// The actions of a focus screen (Check, Next, Hint, Explain it to me).
//
//   Phone (under `tab`): a bar fixed to the bottom of the screen, white with an
//     ink top edge (Notebook) or rounded top corners and a soft shadow (Adventure:
//     the surface outline is 0 there; .shell-bar in src/app/globals.css). It sits on top of the bottom tabs when they show and on the
//     screen's bottom edge when they are hidden (focus mode), clear of the
//     iPhone home indicator either way: it reads the shell's --shell-bottom
//     (see src/components/shell/AppShell.tsx). A spacer as tall as the bar plus
//     the tabs under it keeps the end of the page from hiding behind them.
//   Tablet and laptop (from `tab`): inline, where it is placed (under the stage).
//   The bar carries `data-sticky-bar="dock"`: where the floating Sparky button
//   shows (phones, outside practice sessions), the bar keeps a lane free at its
//   right end and the button docks in it (src/app/globals.css), so it covers
//   neither these buttons nor the content above the bar. Mark every other bar
//   fixed to the bottom with plain `data-sticky-bar`: the button lifts above it.
//
// The children are the buttons, in reading order; on a phone they share one row
// (give the main one `flex-1`).
//
//   <ActionBar aria-label="Question actions">
//     <Button variant="secondary">Hint</Button>
//     <Button className="flex-1">Check</Button>
//   </ActionBar>

export interface ActionBarProps {
  children: ReactNode;
  /** Names the group of buttons for screen readers. */
  'aria-label'?: string;
  /** Extra classes for the row of buttons. */
  className?: string;
}

export default function ActionBar({ children, className = '', ...rest }: ActionBarProps) {
  return (
    <>
      <div aria-hidden="true" className="h-[calc(6rem_+_var(--shell-bottom,0px))] tab:hidden" />
      <div
        role="group"
        aria-label={rest['aria-label']}
        data-sticky-bar="dock"
        className="shell-bar fixed left-[var(--shell-left,0px)] right-0 bottom-[var(--shell-bottom,0px)] z-40 bg-card border-t-outline border-line-strong px-4 pt-3 pb-[calc(12px_+_max(0px,env(safe-area-inset-bottom,0px)_-_var(--shell-bottom,0px)))] tab:static tab:z-auto tab:bg-transparent tab:border-t-0 tab:p-0"
      >
        <div className={`mx-auto max-w-[var(--content-max,560px)] flex items-center gap-3 tab:max-w-none tab:flex-wrap ${className}`}>
          {children}
        </div>
      </div>
    </>
  );
}
