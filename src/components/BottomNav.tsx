'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { activeTab, isSparkyWidgetHidden, type TabHref } from '@/lib/navVisibility';
import { requestOpenSparky } from '@/lib/sparkyContext';
import { useStudent } from '@/components/shell/StudentProvider';
import NavGlyph, { type NavGlyphName } from '@/components/shell/NavGlyph';
import SidebarLookSwitch from '@/components/look/SidebarLookSwitch';
import { preloadSparkyPanel } from '@/components/SparkyWidget';

// The app's navigation, in three layouts chosen by CSS alone (no width checks in
// JavaScript, so the first paint is already right and nothing jumps):
//
//   under `tab` (700px)   bottom tabs: the four destinations, fixed to the bottom
//   `tab` to `lap`        the ink "notebook spine" rail, 96px, fixed on the left:
//                         logo, the four destinations as index tabs (glyph over a
//                         short label), then "Ask Sparky" and the child's avatar
//   from `lap` (1360px)   the sidebar, 232px: logo and name, the destinations with
//                         labels, Sparky's tip, "Ask Sparky", the child's name and
//                         grade. In focus mode it stays the rail.
//
// The shell (src/components/shell/AppShell.tsx) decides whether it shows at all and
// passes `focus` (src/lib/navVisibility.ts isFocusPath) and `phoneHidden`.
//
// Only the four destinations live inside <nav aria-label="Main">: the end-to-end
// tests count its links (exactly four, none to /profile). The logo, Sparky's tip,
// "Ask Sparky" and the profile link sit in the same rail but outside the landmark.

const NAV: { href: TabHref; glyph: NavGlyphName; label: string; tabColour: string }[] = [
  { href: '/home',     glyph: 'home',     label: 'Today',    tabColour: 'before:bg-sparky' },
  { href: '/learn',    glyph: 'learn',    label: 'Learn',    tabColour: 'before:bg-topic-algebra' },
  { href: '/practice', glyph: 'practice', label: 'Practise', tabColour: 'before:bg-topic-parts' },
  { href: '/progress', glyph: 'progress', label: 'Progress', tabColour: 'before:bg-topic-number' },
];

export interface BottomNavProps {
  /** Focus mode: the laptop sidebar stays the narrow rail. */
  focus: boolean;
  /** Hide the bottom tabs on a phone (practice session, focus mode). The rail still shows from `tab`. */
  phoneHidden: boolean;
}

// The rail and sidebar draw on ink: focus rings there are sunflower, not indigo.
const ON_INK_FOCUS = 'focus-visible:outline-focus-dark';

function itemClass(active: boolean, focus: boolean, tabColour: string): string {
  const base =
    'relative flex flex-col items-center justify-center gap-0.5 font-extrabold text-caption ' +
    'transition-[transform,background-color,color] duration-150 active:scale-95';
  // Phone: a tab in the bottom bar.
  const phone = active
    ? 'flex-1 min-h-[56px] rounded-control text-ink bg-action-soft ring-2 ring-inset ring-line-strong'
    : 'flex-1 min-h-[56px] rounded-control text-ink-muted hover:text-ink';
  // Tablet rail: an index tab sticking out of the spine; the lit one joins the page.
  const rail =
    `tab:flex-none tab:min-h-[72px] tab:rounded-l-card tab:rounded-r-none tab:pr-[10px] tab:ring-0 tab:focus-visible:outline-sparky ` +
    (active ? 'tab:bg-canvas tab:text-ink ' : 'tab:bg-transparent tab:text-white/85 tab:hover:text-white ') +
    `before:hidden tab:before:block before:content-[''] before:absolute ${tabColour} ` +
    (active
      ? 'before:-left-[10px] before:inset-y-0 before:w-[10px]'
      : 'before:left-0 before:top-[14px] before:bottom-[14px] before:w-[5px] before:rounded-r before:opacity-90');
  // Laptop sidebar: a row with the label beside the glyph.
  const sidebar = focus
    ? ''
    : 'lap:flex-row lap:justify-start lap:gap-3 lap:min-h-[56px] lap:pl-[18px] lap:pr-[14px] lap:text-body' +
      (active ? ' lap:before:-left-[14px] lap:before:w-[14px]' : '');
  return `${base} ${phone} ${rail} ${sidebar}`;
}

function Logo({ focus }: { focus: boolean }) {
  return (
    <div
      className={`hidden tab:flex flex-col items-center gap-1 pr-[10px] mb-[18px] ${
        focus ? '' : 'lap:flex-row lap:justify-start lap:gap-2.5 lap:pr-[14px] lap:mb-[26px]'
      }`}
    >
      <svg
        viewBox="0 0 48 48"
        aria-hidden="true"
        className={`w-[52px] h-[52px] shrink-0 ${focus ? '' : 'lap:w-11 lap:h-11'}`}
      >
        <rect x="6" y="7" width="38" height="38" rx="12" className="fill-black/40" />
        <rect x="3" y="4" width="38" height="38" rx="12" strokeWidth="2.5" className="fill-sparky stroke-white" />
        <path
          d="m22 10 3.6 8.4L34 22l-8.4 3.6L22 34l-3.6-8.4L10 22l8.4-3.6z"
          strokeWidth="2.5"
          strokeLinejoin="round"
          className="fill-white stroke-ink"
        />
      </svg>
      <span className={`${focus ? 'sr-only' : 'sr-only lap:not-sr-only'} font-display text-heading text-white`}>
        MathSpark
      </span>
    </div>
  );
}

function RailFoot({ focus }: { focus: boolean }) {
  const pathname = usePathname() ?? '';
  const { student } = useStudent();
  if (!student) return null;

  const canAskSparky = !isSparkyWidgetHidden(pathname);
  const wide = !focus;

  return (
    <div
      className={`hidden tab:flex flex-col items-center gap-2.5 mt-auto pt-4 pr-[10px] ${
        wide ? 'lap:items-stretch lap:gap-3.5 lap:pr-[14px]' : ''
      }`}
    >
      {wide && (
        <p className="hidden lap:block bg-card/10 rounded-control p-3 text-label text-white/90">
          <span className="block font-display text-body text-sparky">Sparky&apos;s tip</span>
          Little and often wins. Ten minutes today keeps your streak glowing.
        </p>
      )}

      {canAskSparky && (
        <button
          type="button"
          onClick={requestOpenSparky}
          onPointerEnter={preloadSparkyPanel}
          onFocus={preloadSparkyPanel}
          className={`flex flex-col items-center justify-center gap-0.5 w-[76px] min-h-[64px] px-1 rounded-control bg-sparky text-ink text-caption font-extrabold leading-tight text-center active:scale-95 transition-transform duration-150 ${ON_INK_FOCUS} ${
            wide ? 'lap:w-auto lap:min-h-[52px] lap:flex-row lap:justify-start lap:gap-3 lap:px-4 lap:text-label' : ''
          }`}
        >
          <NavGlyph name="sparky" />
          <span>Ask Sparky</span>
        </button>
      )}

      <Link
        href="/profile"
        className={`flex items-center gap-2.5 min-h-[52px] rounded-full text-white ${ON_INK_FOCUS} ${
          wide ? 'lap:rounded-control' : ''
        }`}
      >
        <span
          aria-hidden="true"
          className={`grid place-items-center w-[52px] h-[52px] shrink-0 rounded-full border-[3px] border-white ring-2 ring-line-strong font-display text-heading text-white ${
            wide ? 'lap:w-11 lap:h-11' : ''
          }`}
          style={{ backgroundColor: student.avatarColor }}
        >
          {student.name.charAt(0).toUpperCase()}
        </span>
        <span className="sr-only">Your profile: </span>
        <span className={`${wide ? 'sr-only lap:not-sr-only' : 'sr-only'} min-w-0`}>
          <span className="block text-body font-extrabold leading-tight truncate">{student.name}</span>
          <span className="block text-caption text-white/75">Grade {student.grade}</span>
        </span>
      </Link>
      {wide && <SidebarLookSwitch />}
    </div>
  );
}

function ShellNav({ from, focus, phoneHidden }: BottomNavProps & { from: string | null }) {
  const pathname = usePathname() ?? '';
  // Which destination is lit: see activeTab in src/lib/navVisibility.ts.
  const current = activeTab(pathname, from);

  return (
    // Phone: `contents`, so the <nav> inside is laid out on its own as the fixed
    // bottom bar and the rail-only parts are hidden. From `tab`: the fixed rail.
    <div
      className={`${phoneHidden ? 'hidden' : 'contents'} tab:flex tab:flex-col tab:fixed tab:inset-y-0 tab:left-0 tab:z-50 tab:w-[96px] tab:bg-night tab:[--focus-ring:var(--color-focus-ring-dark)] tab:py-4 tab:pl-[10px] tab:overflow-y-auto tab:overflow-x-hidden scrollbar-hide ${
        focus ? '' : 'lap:w-[232px] lap:py-5 lap:pl-[14px]'
      }`}
    >
      <Logo focus={focus} />

      <nav
        aria-label="Main"
        className="fixed bottom-0 left-0 right-0 z-50 flex gap-1 bg-card border-t-2 border-line-strong px-2 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom,0px))] tab:static tab:z-auto tab:flex-col tab:gap-2 tab:bg-transparent tab:border-t-0 tab:p-0"
      >
        {NAV.map(({ href, glyph, label, tabColour }) => {
          const active = current === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={itemClass(active, focus, tabColour)}
            >
              <NavGlyph name={glyph} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <RailFoot focus={focus} />
    </div>
  );
}

/** Reads the `?from=` hint. Kept apart so only this part waits on the query string. */
function ShellNavWithOrigin(props: BottomNavProps) {
  const searchParams = useSearchParams();
  return <ShellNav {...props} from={searchParams.get('from')} />;
}

export default function BottomNav(props: BottomNavProps) {
  // If the query string is not available yet, the nav still shows (lit as if
  // the page had no hint, until the hint is known).
  return (
    <Suspense fallback={<ShellNav {...props} from={null} />}>
      <ShellNavWithOrigin {...props} />
    </Suspense>
  );
}
