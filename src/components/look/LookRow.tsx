'use client';

import { useState } from 'react';
import ListRow from '@/components/ui/ListRow';
import { useLook } from '@/lib/look/LookProvider';
import { LOOK_NAMES } from '@/lib/look/looks';
import LookChooserDialog from '@/components/look/LookChooserDialog';
import { CHOOSER_WORDS } from '@/components/look/lookChoice';
import { useChooserAvailable } from '@/components/look/useLookPick';

/**
 * The "Look" row in Profile (design/looks/world/chooser.html, "Profile, any
 * time"): the current look's name and "Change", opening the same two cards in a
 * dialog. Nothing at all while LOOK_CHOOSER is off.
 */
export default function LookRow() {
  const available = useChooserAvailable();
  const { look } = useLook();
  const [open, setOpen] = useState(false);
  if (!available) return null;
  return (
    <>
      <ListRow
        onClick={() => setOpen(true)}
        icon="sparkle"
        title={CHOOSER_WORDS.rowTitle}
        sub={LOOK_NAMES[look]}
        status={{ label: CHOOSER_WORDS.rowChange, tone: 'action' }}
      />
      {open ? <LookChooserDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}
