'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { activeTab, isSparkyWidgetHidden, type TabHref } from '@/lib/navVisibility';
import { requestOpenSparky } from '@/lib/sparkyContext';
import { useStudent } from '@/components/shell/StudentProvider';
import NavGlyph, { type NavGlyphName } from '@/components/shell/NavGlyph';
import { preloadSparkyPanel } from '@/components/SparkyWidget';
import SidebarLookSwitch from '@/components/shell/SidebarLookSwitch';
import Sparky from '@/components/Sparky';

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
//
// Two dresses, one structure. Everything that differs by look is a look token read
// through the shell utilities in src/app/globals.css ("The shell's dress"), so the
// nearest [data-look] decides and nothing here names a look:
//   Notebook   ink spine, ring binding, coloured index-tab marks; the lit phone tab
//              is soft indigo with an ink ring
//   Adventure  calm night sky with a few faint stars; the lit tab is a paper tab
//              joining the page with curved corners; the lit phone tab carries a
//              gold disc; a gold logo and a gold Ask Sparky button with an edge
// Night surfaces set `--sparky-line: white` so Sparky's arms show on them.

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
  /**
   * Developer previews only (/dev/shell/states): the tab to light, instead of the
   * one the route gives (activeTab). Leave unset in the app.
   */
  current?: TabHref | null;
}

// The rail and sidebar draw on ink: focus rings there are sunflower, not indigo.
const ON_INK_FOCUS = 'focus-visible:outline-focus-dark';

function itemClass(active: boolean, focus: boolean, tabColour: string): string {
  const base =
    'nav-item relative flex flex-col items-center justify-center gap-0.5 font-extrabold text-caption ' +
    'transition-[transform,background-color,color] duration-150 active:scale-95';
  // Phone: a tab in the bottom bar. The lit one: .nav-tab-on (soft indigo and an ink
  // ring in Notebook; in Adventure the glyph's gold disc shows it).
  const phone = active
    ? 'flex-1 min-h-[56px] rounded-control text-ink nav-tab-on'
    : 'flex-1 min-h-[56px] rounded-control text-ink-muted hover:text-ink';
  // Tablet rail: an index tab sticking out of the spine; the lit one joins the page.
  // The coloured mark (`before:`) shows only where --nav-tab-mark is visible (Notebook).
  const rail =
    `tab:flex-none tab:min-h-[72px] tab:rounded-l-card tab:rounded-r-none tab:pr-[10px] tab:ring-0 tab:focus-visible:outline-sparky ` +
    (active ? 'tab:bg-canvas tab:text-ink ' : 'tab:bg-transparent tab:text-white/85 tab:hover:text-white ') +
    `before:hidden tab:before:block before:content-[''] before:absolute before:[visibility:var(--nav-tab-mark)] ${tabColour} ` +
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
      {/* Notebook: a sunflower square with a hard shadow and an inked star. */}
      <svg
        viewBox="0 0 48 48"
        aria-hidden="true"
        className={`nav-notebook-part w-[52px] h-[52px] shrink-0 ${focus ? '' : 'lap:w-11 lap:h-11'}`}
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
      {/* Adventure: a gold tile with a 4px gold edge and a night-blue star. */}
      <svg
        viewBox="0 0 52 52"
        aria-hidden="true"
        className={`nav-world-part w-[52px] h-[52px] shrink-0 ${focus ? '' : 'lap:w-11 lap:h-11'}`}
      >
        <rect width="52" height="52" rx="16" className="fill-sparky-edge" />
        <rect width="52" height="48" rx="16" className="fill-sparky" />
        <path
          d="M12 1.5l2.8 7.7 7.7 2.8-7.7 2.8L12 22.5l-2.8-7.7L1.5 12l7.7-2.8z"
          transform="translate(12 10) scale(1.1667)"
          className="fill-night"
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
        <p className="nav-tip hidden lap:block p-3 text-label text-white/90">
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
          className={`nav-ask flex flex-col items-center justify-center gap-0.5 w-[76px] min-h-[64px] px-1 rounded-control bg-sparky text-ink text-caption font-extrabold leading-tight text-center active:scale-95 transition-transform duration-150 [--sparky-line:var(--color-ink)] ${ON_INK_FOCUS} ${
            wide ? 'lap:w-auto lap:min-h-[52px] lap:flex-row lap:justify-start lap:gap-3 lap:px-4 lap:text-label' : ''
          }`}
        >
          {/* Notebook: the chat glyph. Adventure: gold Sparky himself, as drawn. */}
          <NavGlyph name="sparky" className="nav-notebook-part-flex" />
          <span className="nav-world-part shrink-0" aria-hidden="true">
            <Sparky mood="hello" size={30} className="block" />
          </span>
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
          className={`grid place-items-center w-[52px] h-[52px] shrink-0 rounded-full border-[3px] border-white ring-2 ring-[color:var(--nav-avatar-ring)] font-display text-heading text-white ${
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

      {/* Slot: the small look switch under the child's card (laptop sidebar only,
          not in focus mode). SidebarLookSwitch renders nothing until the chooser
          work (W1-d) fills it; it decides for itself when to show (LOOK_CHOOSER on,
          `lap` and up). Render no wrapper here: an empty flex item would add a gap. */}
      {wide && <SidebarLookSwitch />}
    </div>
  );
}

function ShellNav({ from, focus, phoneHidden, current: preview }: BottomNavProps & { from: string | null }) {
  const pathname = usePathname() ?? '';
  // Which destination is lit: see activeTab in src/lib/navVisibility.ts.
  const current = preview !== undefined ? preview : activeTab(pathname, from);

  return (
    // Phone: `contents`, so the <nav> inside is laid out on its own as the fixed
    // bottom bar and the rail-only parts are hidden. From `tab`: the fixed rail.
    <div
      className={`${phoneHidden ? 'hidden' : 'contents'} tab:flex tab:flex-col tab:fixed tab:inset-y-0 tab:left-0 tab:z-50 tab:w-[96px] tab:bg-night shell-rail tab:[--focus-ring:var(--color-focus-ring-dark)] tab:[--sparky-line:white] tab:py-4 tab:pl-[10px] tab:overflow-y-auto tab:overflow-x-hidden scrollbar-hide ${
        focus ? '' : 'lap:w-[232px] lap:py-5 lap:pl-[14px]'
      }`}
    >
      <Logo focus={focus} />

      <nav
        aria-label="Main"
        className="shell-bar fixed bottom-0 left-0 right-0 z-50 flex gap-1 bg-card border-t-outline border-line-strong px-2 pt-[calc(8px_-_var(--outline-width))] pb-[calc(6px+env(safe-area-inset-bottom,0px))] tab:static tab:z-auto tab:flex-col tab:gap-2 tab:bg-transparent tab:border-t-0 tab:p-0"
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
              {/* The lit rail tab's curved joins into the page (Adventure; none in Notebook). */}
              {active && <span aria-hidden="true" className="nav-tab-join hidden tab:block" />}
              <span className="nav-disc">
                <NavGlyph name={glyph} />
              </span>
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
