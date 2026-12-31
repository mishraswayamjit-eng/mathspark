import type { TopicFamily } from '@/data/topicColors';

// ┌─────────────────────────────────────────────────────────────────────────┐
// │ SCENE SLOT for the Adventure hero on Home.                              │
// │ The place scenes (src/components/places/, agent W1-b) are drawn in      │
// │ parallel. At merge, replace the body of `heroScene` with                │
// │     return <PlaceScene family={family} variant="hero" />;               │
// │ (it must fill its box: the hero gives it `absolute inset-0`).           │
// │ Until then this is a plain placeholder: sky, sun and three bands of     │
// │ the family's colours. No words, no maths.                               │
// └─────────────────────────────────────────────────────────────────────────┘

/** The scene behind the hero card for a topic family. Decoration only. */
export function heroScene(family: TopicFamily) {
  return <HeroScenePlaceholder family={family} />;
}

// Whole class names per family (never joined from parts; see topicColors.ts).
const BANDS: Record<TopicFamily, { wash: string; tint: string; mid: string; deep: string }> = {
  parts: {
    wash: 'fill-topic-parts-wash',
    tint: 'fill-[color:var(--color-topic-parts-tint)]',
    mid: 'fill-topic-parts',
    deep: 'fill-topic-parts-deep',
  },
  algebra: {
    wash: 'fill-topic-algebra-wash',
    tint: 'fill-[color:var(--color-topic-algebra-tint)]',
    mid: 'fill-topic-algebra',
    deep: 'fill-topic-algebra-deep',
  },
  number: {
    wash: 'fill-topic-number-wash',
    tint: 'fill-[color:var(--color-topic-number-tint)]',
    mid: 'fill-topic-number',
    deep: 'fill-topic-number-deep',
  },
  comparing: {
    wash: 'fill-topic-comparing-wash',
    tint: 'fill-[color:var(--color-topic-comparing-tint)]',
    mid: 'fill-topic-comparing',
    deep: 'fill-topic-comparing-deep',
  },
  shape: {
    wash: 'fill-topic-shape-wash',
    tint: 'fill-[color:var(--color-topic-shape-tint)]',
    mid: 'fill-topic-shape',
    deep: 'fill-topic-shape-deep',
  },
};

/** Placeholder scene: fills its box (slice), aria-hidden. */
export function HeroScenePlaceholder({ family }: { family: TopicFamily }) {
  const c = BANDS[family];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 400 220"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full"
      data-scene-placeholder={family}
    >
      <rect width="400" height="220" className={c.wash} />
      <circle cx="72" cy="52" r="24" className="fill-star opacity-40" />
      <path d="M-10 128Q70 100 150 124T300 112 410 120V230H-10Z" className={c.tint} />
      <path d="M-10 156Q60 140 130 154T270 146 410 152V230H-10Z" className={`${c.mid} opacity-70`} />
      <path d="M-10 180Q80 166 170 178T330 172 410 176V230H-10Z" className={c.mid} />
      <path d="M-10 202Q90 192 190 200T410 198V230H-10Z" className={c.deep} />
      <g className="fill-card opacity-90">
        <circle cx="120" cy="166" r="3" />
        <circle cx="150" cy="162" r="3" />
        <circle cx="180" cy="160" r="3" />
        <circle cx="210" cy="161" r="3" />
      </g>
    </svg>
  );
}
