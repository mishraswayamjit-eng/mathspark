import type { ReactNode } from 'react';
import { WidePage } from '@/components/ui/PageColumn';
import PageHeader, { type PageHeaderProps } from '@/components/ui/PageHeader';

// The frame of every parent screen (Notebook look, the calm grown-up version):
// the shared header, then the page on the graph paper. No app navigation at
// any width (the parent area is chrome-free, see isAppChromeHidden), so the
// frame brings its own side margins. No tilt, no doodles, no Sparky wobble.
//
//   Phone (under `tab`): the ink header bar edge to edge, content 16px in.
//   Tablet and laptop: the title on the paper, content in a centred column
//     (at most 1240px) with wider margins. The page lays itself out inside
//     (Panes: one column, two panes, three areas).
//
// No hooks, so server and client pages can both use it.

export interface ParentFrameProps {
  header: PageHeaderProps;
  children: ReactNode;
  /** `narrow` for a single form (add a child): at most 560px. */
  width?: 'wide' | 'narrow';
}

export default function ParentFrame({ header, children, width = 'wide' }: ParentFrameProps) {
  const max = width === 'narrow' ? 'tab:max-w-[624px]' : 'tab:max-w-[1304px] lap:max-w-[1336px]';
  // The header is a direct child of the tall column so it stays sticky; the
  // column's padding plus the header's own 16px lines its title up with the content.
  return (
    <WidePage>
      <div className="min-h-screen bg-paper animate-fade-in">
        <div className={`mx-auto w-full tab:px-4 lap:px-8 ${max}`}>
          <PageHeader {...header} />
          <div className="px-4 pt-4 pb-16 tab:pt-2">{children}</div>
        </div>
      </div>
    </WidePage>
  );
}
