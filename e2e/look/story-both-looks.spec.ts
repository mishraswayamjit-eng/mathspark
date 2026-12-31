import { publicTest as test } from '../fixtures/auth';
import {
  expectKindWording,
  expectNoSidewaysScroll,
  isChooserOn,
  noDatabase,
  settle,
  useAdventure,
  watchConsole,
} from './lookHelpers';

// The story pages (/dev/*-story) in both looks, at a phone (390) and a laptop
// (1440) width. They need no database and no sign-in.
//
// Each page must load, log no console error, never scroll sideways and show no
// child-facing word that is never used (Wrong, Incorrect, Failed, Error).
//
// Skips:
// - the whole page when the developer pages are closed (a production build
//   without the unlock cookie answers "not found"; see src/app/(app)/dev/gate.ts).
//   CI runs a production build, so all of these skip there today.
// - the Adventure runs when LOOK_CHOOSER is off (the look cookie is then ignored).

const STORY_PAGES = [
  '/dev/cards-story',
  '/dev/chooser-story',
  '/dev/home-story',
  '/dev/learn-story',
  '/dev/learn-sub-story',
  '/dev/lesson-story',
  '/dev/look-story',
  '/dev/parents-story',
  '/dev/practice-story',
  '/dev/progress-story',
  '/dev/states-story',
  '/dev/tests-story',
] as const;

/**
 * The story pages' own captions, for developers: "Error screen (home)" on
 * /dev/states-story and "Error: chapters" (the error-screen picker) on
 * /dev/parents-story. The screens they show are still checked.
 */
const STORY_CAPTIONS = /^(Error screen\b.*|Error: .*)$/;

const WIDTHS = [390, 1440] as const;
const LOOKS = ['notebook', 'world'] as const;

test.describe('Story pages in both looks', () => {
  // Story pages fetch nothing they need; /api calls are answered by the test
  // so a missing database never shows up as a fault of the page.
  test.beforeEach(async ({ page }) => {
    await noDatabase(page);
  });

  for (const look of LOOKS) {
    for (const width of WIDTHS) {
      for (const path of STORY_PAGES) {
        test(`${path} — ${look === 'world' ? 'Adventure' : 'Notebook'} at ${width}`, async ({
          page,
          request,
          baseURL,
        }) => {
          test.setTimeout(90_000);
          if (look === 'world') {
            test.skip(!(await isChooserOn(request)), 'LOOK_CHOOSER is off: there is no Adventure look to show');
            await useAdventure(page.context(), baseURL);
          }
          await page.setViewportSize({ width, height: width < 700 ? 844 : 900 });
          const errors = watchConsole(page);

          const res = await page.goto(path, { waitUntil: 'domcontentloaded' });
          test.skip(res?.status() === 404, 'The developer pages are closed on this build');
          test.expect(res?.ok(), `${path} answered ${res?.status()}`).toBeTruthy();
          await settle(page);

          if (look === 'world') {
            await test.expect(page.locator('html')).toHaveAttribute('data-look', 'world');
          } else {
            await test.expect(page.locator('html')).not.toHaveAttribute('data-look', 'world');
          }
          await expectNoSidewaysScroll(page);
          await expectKindWording(page, STORY_CAPTIONS);
          test.expect(errors, 'console errors').toEqual([]);
        });
      }
    }
  }
});
