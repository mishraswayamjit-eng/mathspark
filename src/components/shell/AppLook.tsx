import type { ReactNode } from 'react';
import { getLook, hasChosenLook } from '@/lib/look/server';
import { isLookChooserOn } from '@/lib/look/switch';
import { LookProvider } from '@/lib/look/LookProvider';

// The child's look, for the app (everything under src/app/(app)) and nothing else.
//
// Owner decision (31 Dec 2026): the look chooser matters only inside the app. The front
// door and every page outside (app) are always Notebook and never read the `ms_look`
// cookie, so they can be prerendered (static). The root layout therefore puts only the
// switch's default on <html> (data-look="notebook" with the chooser on) and has no
// provider; this part, used by the (app) layout, reads the cookie (that layout renders
// per request anyway) and:
//   - gives the provider the look, so the app shell's own data-look is right in the
//     first HTML (no flash inside the shell);
//   - writes the look onto <html> with a one-line script at the top of the page, before
//     anything below it is drawn (the <html>/<body> paper and dialogs that sit outside the
//     shell). On a move between pages without a reload the provider keeps <html> in step
//     itself (LookProvider), and puts Notebook back when the app is left.
// With LOOK_CHOOSER off nothing is read or written: the provider says Notebook, no script.
export default function AppLook({ children }: { children: ReactNode }) {
  const chooserOn = isLookChooserOn();
  const look = getLook();
  return (
    <LookProvider initialLook={look} chooserOn={chooserOn} chosen={hasChosenLook()}>
      {chooserOn ? (
        // `look` is one of the two look names (parseLookCookie accepts nothing else).
        <script dangerouslySetInnerHTML={{ __html: `document.documentElement.setAttribute('data-look',${JSON.stringify(look)})` }} />
      ) : null}
      {children}
    </LookProvider>
  );
}
