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
    pathname === '/seed' ||
    pathname === '/pricing' ||
    pathname.startsWith('/auth/') ||
    pathname.startsWith('/parent/') ||
    pathname.startsWith('/student/') ||
    pathname.startsWith('/profile/') ||    // public profiles (e.g. /profile/abc123)
    (pathname.startsWith('/test/') && pathname !== '/test/') ||
    pathname.startsWith('/practice/papers/') ||  // hide during practice paper exams
    pathname.startsWith('/flashcards/session')   // hide during active flashcard sessions
  );
}

/** Screens that live directly under /practice/ but are not a practice session. */
const PRACTICE_SECTIONS = ['daily', 'skill-drill', 'exam-tips', 'papers', 'tests', 'exam-papers'];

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
