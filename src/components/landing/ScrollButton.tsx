'use client';

import type { ReactNode } from 'react';
import Glyph, { type GlyphValue } from '@/components/ui/Glyph';

// A button that scrolls to a section of the page (smoothly, unless the visitor
// asked for less motion: the global reduced-motion rule turns smooth scrolling off).
export default function ScrollButton({ targetId, children, className, iconEnd }: {
  targetId: string; children: ReactNode; className?: string; iconEnd?: GlyphValue;
}) {
  return (
    <button
      type="button"
      onClick={() => document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' })}
      className={className}
    >
      {children}
      {iconEnd ? <Glyph value={iconEnd} size={22} /> : null}
    </button>
  );
}
