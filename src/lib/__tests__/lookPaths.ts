/**
 * Which files may know about looks (design/DESIGN.md, "Two looks"). Shared by the guard
 * tests (twoLooks.test.ts, designRatchet.test.ts). Paths are repo-relative with forward
 * slashes, e.g. `src/components/ui/Card.tsx`.
 *
 * A look may change only (1) tokens, (2) shared look parts, (3) three look layouts
 * (the Home hero, the Learn hub, the topic page's route). Every other screen and feature
 * file is written once and must not name a look.
 */

/** Files and folders that may name a look, read useLook(), or draw per look. */
export const LOOK_AWARE: Array<{ re: RegExp; why: string }> = [
  { re: /^src\/lib\/look\//, why: 'the look switch itself' },
  { re: /^src\/components\/ui\//, why: 'shared parts' },
  { re: /^src\/components\/shell\//, why: 'the app shell' },
  { re: /^src\/components\/BottomNav\.tsx$/, why: "the shell's navigation (tabs, rail, sidebar)" },
  { re: /^src\/components\/look\//, why: 'look parts (chooser, note, previews)' },
  { re: /^src\/components\/places\//, why: 'place scenes and emblems (Adventure artwork)' },
  // The three look layouts. Put a layout's per-look views in a `look/` folder beside the
  // feature: src/components/home/look/ (Home hero), src/components/topics/look/ (Learn hub,
  // topic route). `learn/look/` and `lesson/look/` are accepted too.
  { re: /^src\/components\/(?:home|topics|learn|lesson)\/look\//, why: 'the three look layouts' },
  // The three look layouts as built: each is one file that reads the look and picks a view.
  { re: /^src\/components\/home\/(?:HomeHero|HomeDoodle)\.tsx$/, why: 'the Home hero look layout (and its Notebook-only doodle)' },
  { re: /^src\/components\/learn\/LearnHubView\.tsx$/, why: 'the Learn hub look layout' },
  { re: /^src\/components\/topics\/TopicRouteView\.tsx$/, why: 'the topic route look layout' },
  { re: /^src\/components\/Sparky\.tsx$/, why: "Sparky's two dresses" },
  { re: /^src\/components\/sparkyMoods\.ts$/, why: "Sparky's dress names" },
  { re: /^src\/app\/\(app\)\/dev\//, why: 'developer pages and story pages' },
  { re: /^src\/app\/layout\.tsx$/, why: 'the root layout puts the switch default on <html>' },
  { re: /^src\/app\/api\/look\//, why: 'POST /api/look keeps the choice' },
];

export function isLookAware(rel: string): boolean {
  return LOOK_AWARE.some((p) => p.re.test(rel));
}

/**
 * Drawing code with its own colours (figures, diagrams, boards, the mascot): exempt from
 * the screen ratchets, counted separately where it matters.
 */
export const DRAWING_CODE: RegExp[] = [
  /^src\/components\/diagrams\//,
  /^src\/components\/figures\//,
  /^src\/components\/visuals\//,
  /^src\/components\/living\//,
  /^src\/components\/teach\/board\//,
  /^src\/components\/Sparky\.tsx$/,
];
