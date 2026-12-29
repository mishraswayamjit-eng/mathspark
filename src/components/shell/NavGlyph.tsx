// The glyphs of the app shell's navigation: the four destinations and "Ask Sparky",
// drawn with the Notebook icon set. Decorative: the link's text names it.

import Icon, { type IconName } from '@/components/ui/Icon';

export type NavGlyphName = 'home' | 'learn' | 'practice' | 'progress' | 'sparky';

const ICON: Record<NavGlyphName, IconName> = {
  home: 'home',
  learn: 'learn',
  practice: 'practise',
  progress: 'progress',
  sparky: 'chat',
};

export default function NavGlyph({ name, className = '' }: { name: NavGlyphName; className?: string }) {
  return (
    <span className={`inline-flex w-7 h-7 shrink-0 items-center justify-center ${className}`}>
      <Icon name={ICON[name]} size={26} />
    </span>
  );
}
