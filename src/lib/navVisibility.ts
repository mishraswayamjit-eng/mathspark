/**
 * Shared predicate for hiding app chrome (bottom nav, floating widgets) on
 * screens where it would get in the way — landing, auth, onboarding, parent /
 * student portals, pricing, public profiles, and active test / exam / flashcard
 * engine routes.
 *
 * Lifted verbatim from the original BottomNav predicate so both the nav and the
 * Sparky widget hide on exactly the same set of routes (single source of truth).
 */
export function isAppChromeHidden(pathname: string): boolean {
  return (
    pathname === '/' ||
    pathname === '/start' ||
    pathname === '/dev/seed' ||
    pathname === '/pricing' ||
    pathname.startsWith('/auth/') ||
    pathname.startsWith('/parent/') ||
    pathname.startsWith('/student/') ||
    pathname.startsWith('/profile/') ||    // public profiles (e.g. /profile/abc123)
    (pathname.startsWith('/test/') && pathname !== '/test/') ||
    pathname.startsWith('/flashcards/session')   // hide during active flashcard sessions
  );
}

/** Screens that live directly under /practice/ but are not a practice session. */
const PRACTICE_SECTIONS = ['daily', 'skill-drill', 'exam-tips', 'exam-papers'];

/**
 * True on a practice session screen, `/practice/<topicId>` (for example
 * `/practice/grade5` or `/practice/ch11`). False on the practice hub and on
 * the other screens under /practice/ (daily challenge, skill drills, exam
 * tips, papers, tests).
 */
export function isPracticeSessionPath(pathname: string): boolean {
  const prefix = '/practice/';
  if (pathname.indexOf(prefix) !== 0) return false;
  const parts = pathname.slice(prefix.length).split('/').filter((p) => p !== '');
  if (parts.length !== 1) return false;
  return PRACTICE_SECTIONS.indexOf(parts[0]) === -1;
}

/**
 * True on a topic page, `/topic/<nodeId>`. The bottom tab bar is shown there;
 * which tab is lit depends on where the child came from (see BottomNav).
 */
export function isTopicPagePath(pathname: string): boolean {
  return pathname.indexOf('/topic/') === 0;
}

/**
 * The bottom tab bar is hidden wherever the app chrome is, and also during a
 * practice session, which has its own back arrow. (The Sparky widget keeps
 * running there so the session's own "Ask Sparky" buttons can open the chat;
 * only its floating button is put away.)
 */
export function isBottomNavHidden(pathname: string): boolean {
  return isAppChromeHidden(pathname) || isPracticeSessionPath(pathname);
}

/** Number of non-empty path segments after `base` (`/a/b/` under `/a/` is 1). */
function segmentsAfter(pathname: string, base: string): string[] | null {
  if (pathname.indexOf(base) !== 0) return null;
  return pathname.slice(base.length).split('/').filter((p) => p !== '');
}

/**
 * Focus mode: screens where the child is doing the maths, so the shell steps
 * back (see src/components/shell/AppShell.tsx). On a phone the bottom tabs
 * hide; on a laptop the sidebar collapses to the tablet rail so the work gets
 * the width. The rail itself stays on tablets and laptops.
 *
 *   - a practice session, `/practice/<topicId>` (see isPracticeSessionPath)
 *   - a Living Maths lesson, `/learn/living/<questionId>`
 *   - a hands-on lesson, `/learn/hands-on/<lessonId>`
 *   - a lesson level being played, `/learn/lessons/<topicSlug>/<levelId>`
 *   - a running test, `/test/<testId>` (not its results, not the history)
 *   - a flashcard session or game, `/flashcards/session`
 *
 * Hubs and lists (`/practice`, `/learn/living`, `/test`, `/flashcards`, the
 * daily challenge, skill drills, worked examples) are not focus screens.
 * Where the app chrome is hidden entirely (isAppChromeHidden: running tests and
 * flashcard sessions among them) the shell shows no navigation at any width;
 * this helper only says the screen is a focus screen.
 */
export function isFocusPath(pathname: string): boolean {
  if (isPracticeSessionPath(pathname)) return true;

  const living = segmentsAfter(pathname, '/learn/living/');
  if (living && living.length === 1) return true;

  const handsOn = segmentsAfter(pathname, '/learn/hands-on/');
  if (handsOn && handsOn.length === 1) return true;

  const lesson = segmentsAfter(pathname, '/learn/lessons/');
  if (lesson && lesson.length === 2) return true;

  const test = segmentsAfter(pathname, '/test/');
  if (test && test.length === 1 && test[0] !== 'history') return true;

  return pathname === '/flashcards/session' || pathname.indexOf('/flashcards/session/') === 0;
}

/**
 * Where the Sparky chat widget (its floating button on phones, and the
 * "Ask Sparky" item in the tablet rail and laptop sidebar) is not offered:
 * wherever the app chrome is hidden, and on the full chat page itself.
 * The one screen without chrome that keeps the widget is a test's results
 * (isTestResultsPath, below).
 * The widget also needs a signed-in child; that check stays with the caller.
 */
export function isSparkyWidgetHidden(pathname: string): boolean {
  if (isTestResultsPath(pathname)) return false;
  return isAppChromeHidden(pathname) || pathname === '/chat' || pathname.startsWith('/chat/');
}

/**
 * The results review of a test, `/test/<testId>/results`. It has no navigation (the
 * app chrome stays hidden, as for the whole test) but Sparky is offered there: the
 * page is shown only for a marked test, so no answer can still be changed. The
 * running test, `/test/<testId>`, keeps Sparky hidden. The review shows no floating
 * button: each opened question has its own "Ask Sparky" (SparkyWidget).
 */
export function isTestResultsPath(pathname: string): boolean {
  return /^\/test\/[^/]+\/results\/?$/.test(pathname) && !pathname.startsWith('/test/history/');
}

/** The four tabs of the bottom bar, by where each one goes. */
export type TabHref = '/home' | '/learn' | '/practice' | '/progress';

/** True when `pathname` is `base` itself or anything beneath it. */
function under(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(base + '/');
}

/**
 * Which tab a route belongs to: the lit tab says where the child is. Routes
 * with no tab (Sparky chat, homework helper) return null, so no tab is lit.
 *
 * `from` is the page's `?from=` hint, read on two kinds of page only:
 *   - a topic page (/topic/<nodeId>) opened from the Learn tab keeps Learn lit;
 *     otherwise Practise is (it is the "By topic" list's page);
 *   - Strategy Bank and Mistake Patterns are Learn pages (/learn/…) and light
 *     Learn, unless the link that opened them says `from=practice`.
 */
export function activeTab(pathname: string, from: string | null): TabHref | null {
  if (under(pathname, '/home')) return '/home';

  if (isTopicPagePath(pathname)) return from === 'learn' ? '/learn' : '/practice';

  if (under(pathname, '/learn/strategies') || under(pathname, '/learn/mistakes')) {
    return from === 'practice' ? '/practice' : '/learn';
  }
  if (under(pathname, '/learn')) return '/learn';

  if (
    under(pathname, '/practice') ||
    under(pathname, '/chapters') ||
    under(pathname, '/flashcards') ||
    under(pathname, '/test') ||
    under(pathname, '/exam-prep')
  ) return '/practice';

  if (
    under(pathname, '/progress') ||
    under(pathname, '/leaderboard') ||
    under(pathname, '/profile')
  ) return '/progress';

  return null;
}
