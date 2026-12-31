import type { ReactNode } from 'react';
import Icon from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icons/paths';
import type { TopicFamily } from '@/data/topicColors';

// ── Adventure look: the pictures the Learn hub and the topic route show ─────────
//
// PLACEHOLDERS. The real place scenes, island thumbnails, family emblems and the sea
// map are drawn in src/components/places/** (agent W1-b), which this build could not
// import yet. Every picture the two Adventure layouts draw comes from THIS file (or
// from the views' slot props, which win over it), so wiring the real art in is one
// edit here:
//
//   PlaceArt     → <PlaceScene family={family} variant={variant} />   ("hero" | "card" | "thumb")
//   IslandArt    → the place's thumbnail island (or <PlaceScene variant="thumb">)
//   FamilyEmblem → the family emblem
//   SeaMapArt    → the small sea map behind the islands (current place, per-place progress)
//
// Rules for anything put here: decoration only (aria-hidden), no words in the picture
// except place names (owner decision 10.2: place names appear only inside pictures),
// colours from tokens (fill-/stroke- classes, never hex), no motion.
//
// The placeholders are deliberately plain: an island in the family's colours with a
// shape from its maths, and a strip of hills for a scene.

/** Whole class names per family (Tailwind only generates classes written out in full). */
const ART: Readonly<Record<TopicFamily, { mid: string; deep: string; tint: string; wash: string }>> = {
  parts: { mid: 'fill-topic-parts', deep: 'fill-topic-parts-deep', tint: 'fill-topic-parts-tint', wash: 'fill-topic-parts-wash' },
  algebra: { mid: 'fill-topic-algebra', deep: 'fill-topic-algebra-deep', tint: 'fill-topic-algebra-tint', wash: 'fill-topic-algebra-wash' },
  number: { mid: 'fill-topic-number', deep: 'fill-topic-number-deep', tint: 'fill-topic-number-tint', wash: 'fill-topic-number-wash' },
  comparing: { mid: 'fill-topic-comparing', deep: 'fill-topic-comparing-deep', tint: 'fill-topic-comparing-tint', wash: 'fill-topic-comparing-wash' },
  shape: { mid: 'fill-topic-shape', deep: 'fill-topic-shape-deep', tint: 'fill-topic-shape-tint', wash: 'fill-topic-shape-wash' },
};

/** The family's emblem icon (the same drawn icon set as the stickers). */
export const FAMILY_EMBLEM_ICON: Readonly<Record<TopicFamily, IconName>> = {
  number: 'place-value',
  algebra: 'equations',
  parts: 'fractions',
  comparing: 'ratio',
  shape: 'geometry',
};

/** A small shape from the family's maths, drawn in a 40 x 30 box (placeholder emblem on an island). */
function FamilyMark({ family, x, y }: { family: TopicFamily; x: number; y: number }) {
  const c = ART[family];
  switch (family) {
    case 'number': // dots that shrink
      return (
        <g transform={`translate(${x} ${y})`} className={c.deep}>
          <circle cx="6" cy="20" r="6" />
          <circle cx="20" cy="18" r="4.2" />
          <circle cx="31" cy="16.5" r="2.8" />
          <circle cx="39" cy="15.5" r="1.8" />
        </g>
      );
    case 'algebra': // a balance
      return (
        <g transform={`translate(${x} ${y})`}>
          <rect x="18.5" y="4" width="3" height="24" rx="1.5" className={c.deep} />
          <rect x="4" y="4" width="32" height="3" rx="1.5" className={c.deep} />
          <path d="M2 10h10l-5 8z M28 10h10l-5 8z" className={c.mid} />
          <rect x="13" y="26" width="14" height="4" rx="2" className={c.deep} />
        </g>
      );
    case 'parts': // a fruit tree cut in quarters
      return (
        <g transform={`translate(${x} ${y})`}>
          <rect x="18.5" y="18" width="3" height="12" rx="1.5" className={c.deep} />
          <circle cx="20" cy="12" r="11" className={c.tint} />
          <path d="M20 12V1a11 11 0 0 1 11 11z M20 12h11a11 11 0 0 1-11 11z M20 12v11A11 11 0 0 1 9 12z" className={c.mid} />
        </g>
      );
    case 'comparing': // three bars
      return (
        <g transform={`translate(${x} ${y})`} className={c.mid}>
          <rect x="4" y="12" width="8" height="18" rx="2.5" />
          <rect x="16" y="4" width="8" height="26" rx="2.5" className={c.deep} />
          <rect x="28" y="16" width="8" height="14" rx="2.5" />
        </g>
      );
    case 'shape': // two peaks
    default:
      return (
        <g transform={`translate(${x} ${y})`}>
          <path d="M0 30 15 2l15 28z" className={c.mid} />
          <path d="M18 30l11-18 11 18z" className={c.deep} />
        </g>
      );
  }
}

/**
 * An island in the family's colours (placeholder for the place's thumbnail).
 * 152 x 96, scales to its box.
 */
export function IslandArt({ family, className = '' }: { family: TopicFamily; className?: string }) {
  const c = ART[family];
  return (
    <svg viewBox="4 14 152 96" className={className} aria-hidden="true" focusable="false">
      <ellipse cx="80" cy="96" rx="70" ry="14" className="fill-ink opacity-[0.06]" />
      <path d="M14 88c4-22 30-34 66-34s62 12 66 34c-6 10-34 16-66 16S20 98 14 88z" className="fill-star-soft" />
      <path d="M24 80c6-16 28-24 56-24s50 8 56 24c-10 6-30 9-56 9s-46-3-56-9z" className={c.tint} />
      <g transform="translate(48 22) scale(1.6)">
        <FamilyMark family={family} x={0} y={0} />
      </g>
    </svg>
  );
}

export type PlaceArtVariant = 'hero' | 'card' | 'thumb';

/**
 * A place scene (placeholder): the family's wash sky with layered hills and its
 * shape. Fills its box (`preserveAspectRatio="xMidYMid slice"`): give the box a size.
 */
export function PlaceArt({
  family,
  variant = 'card',
  className = '',
}: {
  family: TopicFamily;
  variant?: PlaceArtVariant;
  className?: string;
}) {
  const c = ART[family];
  return (
    <svg
      viewBox="0 0 400 220"
      preserveAspectRatio="xMidYMid slice"
      className={`block w-full h-full ${className}`}
      aria-hidden="true"
      focusable="false"
      data-place-variant={variant}
    >
      <rect width="400" height="220" className={c.wash} />
      <circle cx="320" cy="60" r="30" className="fill-sparky opacity-80" />
      <path d="M-10 140Q90 100 200 132T410 116V230H-10Z" className={c.tint} />
      <path d="M-10 176Q120 140 250 170T410 154V230H-10Z" className={c.mid} />
      <path d="M-10 204Q150 184 280 202T410 196V230H-10Z" className={c.deep} />
      <g transform="translate(250 90) scale(2)">
        <FamilyMark family={family} x={0} y={0} />
      </g>
    </svg>
  );
}

/** The family's emblem (placeholder: the drawn family icon). */
export function FamilyEmblem({ family, size = 22 }: { family: TopicFamily; size?: number }) {
  return <Icon name={FAMILY_EMBLEM_ICON[family]} size={size} />;
}

/**
 * The sea behind the Learn map's islands (placeholder: a dotted route of white dots).
 * `current` is the place of the topic to do next; `progress` is 0 to 100 per place
 * shown (the mean of its exam topics), for a map that wants to draw it.
 */
export function SeaMapArt({
  current,
  progress,
}: {
  current: TopicFamily | null;
  progress: Partial<Record<TopicFamily, number>>;
}): ReactNode {
  void current;
  void progress;
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M8 55 C 20 40, 30 75, 40 70 S 60 40, 70 55 S 85 80, 94 60"
        fill="none"
        className="stroke-card"
        strokeWidth={3}
        strokeDasharray="2 9"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** The gold "you are here" pin (part of the route, not of a place). 34 x 42. */
export function HerePin({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 34 42" className={className} aria-hidden="true" focusable="false">
      <path
        d="M17 41C8 30 3 23 3 15a14 14 0 0 1 28 0c0 8-5 15-14 26z"
        className="fill-sparky stroke-card"
        strokeWidth={3}
      />
      <path d="M17 8l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" className="fill-ink" />
    </svg>
  );
}
