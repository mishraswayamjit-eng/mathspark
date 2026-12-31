import { cookies } from 'next/headers';
import { isLookChooserOn } from '@/lib/look/switch';
import { hasChosenLook } from '@/lib/look/server';
import LookNoteCard from '@/components/look/LookNoteCard';
import { LOOK_NOTE_COOKIE, isLookNoteHidden } from '@/components/look/lookChoice';

/**
 * Server part of the one-time Home note (LookNoteCard). Draws it only when
 * LOOK_CHOOSER is on, this device holds no chosen look (hasChosenLook()), and
 * "Not now" has not been tapped here. With the switch off it returns nothing
 * and reads no cookie, so Home is exactly as before.
 */
export default function LookNote() {
  if (!isLookChooserOn()) return null;
  if (hasChosenLook()) return null;
  if (isLookNoteHidden(cookies().get(LOOK_NOTE_COOKIE)?.value)) return null;
  return <LookNoteCard className="mt-4" />;
}
