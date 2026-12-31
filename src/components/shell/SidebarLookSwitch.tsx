'use client';

// SLOT: the small look switch under the child's card in the laptop sidebar
// (design/PLAYFUL-WORLD-BUILD-PLAN.md section 5, "Laptop sidebar").
//
// BottomNav renders <SidebarLookSwitch /> as the last item of the rail's foot,
// only when the sidebar is wide (not in focus mode). It is a placeholder that
// renders nothing: the chooser work (W1-d) replaces this file's body. Rules for
// whoever fills it:
//   - show only from `lap` (`hidden lap:flex` or similar) and only when the
//     chooser is on (useLook().chooserOn); render null otherwise, so the rail's
//     foot is exactly as it was (no empty flex item, no extra gap);
//   - it sits on the night surface: white or gold text, and the rail already sets
//     --focus-ring to the dark-surface ring;
//   - 48px touch targets; the same words in both looks.

export default function SidebarLookSwitch() {
  return null;
}
