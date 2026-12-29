import type { ReactNode } from 'react';

// The legacy column, and how a page leaves it.
//
// The app shell (src/components/shell/AppShell.tsx) wraps EVERY page under (app)
// in <PageColumn>: a centred column, at most 560px wide, on the paper beside the
// rail or sidebar. A page that has not been given a wide layout yet therefore
// keeps working unchanged on a tablet or laptop; it simply sits in this column.
//
// A page that HAS a wide layout opts out by rendering its content inside
// <WidePage> (for example `<WidePage><Panes … /></WidePage>`). WidePage carries
// the attribute `data-wide`; the column notices it with CSS alone
// (`:has([data-wide])`) and drops its max width, so the page gets the whole
// content area. Nothing runs in JavaScript, so there is no flicker and no
// hydration mismatch, and server and client pages can both use it.
//
// Browser support for `:has()`: Chrome and Edge 105+, Safari 15.4+ (iPadOS 15.4+),
// Firefox 121+. An older browser ignores the rule and keeps the page in the
// column, which still works; it is only narrower.
//
// The column also sets `--content-max` (560px, or `none` on a wide page), which
// fixed bars inside a page (ActionBar, sheets) use to line up with the column.

export interface PageColumnProps {
  children: ReactNode;
  className?: string;
}

export default function PageColumn({ children, className = '' }: PageColumnProps) {
  return (
    <div
      data-page-column=""
      className={`mx-auto w-full max-w-[560px] [--content-max:560px] has-[[data-wide]]:max-w-none has-[[data-wide]]:[--content-max:none] ${className}`}
    >
      {children}
    </div>
  );
}

export interface WidePageProps {
  children: ReactNode;
  className?: string;
}

/** Renders a page across the whole content area instead of the 560px legacy column. */
export function WidePage({ children, className = '' }: WidePageProps) {
  return (
    <div data-wide="" className={`w-full ${className}`}>
      {children}
    </div>
  );
}
