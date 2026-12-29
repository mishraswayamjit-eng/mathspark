// The glyphs of the app shell's navigation: the four destinations and "Ask Sparky".
// TEMPORARY: today's emoji, decorative only. The lead swaps this body for the drawn
// <Icon> set (src/components/ui/Icon.tsx) after the Phase 0 merge; callers stay as they are.

export type NavGlyphName = 'home' | 'learn' | 'practice' | 'progress' | 'sparky';

const EMOJI: Record<NavGlyphName, string> = {
  home: '🏠',
  learn: '📖',
  practice: '⚡',
  progress: '📊',
  sparky: '💬',
};

export default function NavGlyph({ name, className = '' }: { name: NavGlyphName; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex w-7 h-7 shrink-0 items-center justify-center text-heading leading-none ${className}`}
    >
      {EMOJI[name]}
    </span>
  );
}
