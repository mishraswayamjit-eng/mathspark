import type { ReactNode } from 'react';
import { getLook, hasChosenLook } from '@/lib/look/server';
import { htmlLookScript, isLookChooserOn } from '@/lib/look/switch';
import { LookProvider } from '@/lib/look/LookProvider';
import { QuestsSetting } from '@/lib/look/dress';
import { isAdventureQuestsOn } from '@/lib/adventure/switch';

// The child's look, for the app (everything under src/app/(app)) and nothing else.
//
// Owner decisions: the front door and every page outside (app) are always Notebook and never
// read the `ms_look` cookie, so they can be prerendered (31 Dec 2026). Inside the app, the
// look chosen on this device applies only to a signed-in child: every page a visitor sees
// before signing in (/start, /student/login, /auth/*) is Notebook too (1 Jan 2027; appLook()
// in src/lib/look/switch.ts). The root layout puts only the switch's default on <html>; this
// part, used by the (app) layout (which renders per request anyway), reads the cookie and:
//   - gives the provider the device's look and whether a child is signed in, so the app
//     shell's own data-look is right in the first HTML (no flash inside the shell). The
//     provider follows a sign-in without a reload (LookFollowsChild) and a pick;
//   - for a signed-in child, writes the look onto <html> with a one-line script at the top
//     of the page, before anything below it is drawn (the <html>/<body> paper and dialogs
//     that sit outside the shell). On a move between pages without a reload the provider
//     keeps <html> in step itself (LookProvider), and puts Notebook back when the app is left.
// With LOOK_CHOOSER off nothing is read or written: the provider says Notebook, no script.
// It also hands down ADVENTURE_QUESTS (src/lib/adventure/switch.ts): off, Adventure keeps the
// Notebook parts in its own colours (src/lib/look/dress.ts).
export default function AppLook({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  const chooserOn = isLookChooserOn();
  const deviceLook = getLook();
  // `deviceLook` is one of the two look names (parseLookCookie accepts nothing else).
  const script = chooserOn ? htmlLookScript(signedIn, deviceLook) : null;
  return (
    <LookProvider initialLook={deviceLook} chooserOn={chooserOn} chosen={hasChosenLook()} signedIn={signedIn}>
      {script ? <script dangerouslySetInnerHTML={{ __html: script }} /> : null}
      <QuestsSetting on={isAdventureQuestsOn()}>{children}</QuestsSetting>
    </LookProvider>
  );
}
