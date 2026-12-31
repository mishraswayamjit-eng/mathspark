import { useId } from 'react';
import { topicFamily, type TopicFamily } from '@/data/topicColors';
import s from './places.module.css';
import { paint, placeVars, type PlaceKey } from './palette';
import { EmblemDisc, PlaceFrame, type PlaceArt, type PlaceProps, type PlaceVariant } from './shapes';
import { NeutralMotif, SummitMotif } from './Summit';
import { BAY } from './BalanceBay';
import { DUNES } from './DotDunes';
import { MARKET } from './MixingMarket';
import { ORCHARD } from './FractionOrchard';
import { PEAKS } from './ShapePeaks';

// The entry point for the place pictures (the Adventure look's artwork for the
// five topic families). Only shared look parts and the three look layouts draw
// these; screens never pick a place themselves.
//
//   <PlaceScene family="algebra" variant="hero" idle />    Home's big scene
//   <PlaceScene topic="gr5_fractions" variant="card" />     a card top (the topic's family)
//   <PlaceScene family="shape" variant="band" />            a wide strip, picture on the right
//   <PlaceScene family="number" variant="thumb" />          small
//   <PlaceEmblem family="tests" size={40} />                the IPM Summit (tests)
//
// Every picture fills the box it is put in (size the box; the picture is
// cropped to fit, never stretched), except the emblem, which takes `size`.
// Decorative by default (aria-hidden); pass `label` only when nothing beside
// the picture says what it is. Place names appear only on the signpost inside
// the hero picture (drawn in the scene, or Home's PlaceSign), never as text in a screen.

/** The five places, by topic family. */
export const PLACES: Readonly<Record<TopicFamily, PlaceArt>> = {
  parts: ORCHARD,
  algebra: BAY,
  number: DUNES,
  comparing: MARKET,
  shape: PEAKS,
};

/** Each place's name as painted on its signpost (art only: never a heading, label or button). */
export const PLACE_NAMES: Readonly<Record<TopicFamily, string>> = {
  parts: ORCHARD.name,
  algebra: BAY.name,
  number: DUNES.name,
  comparing: MARKET.name,
  shape: PEAKS.name,
};

/**
 * A place's signpost at page size, for Home's hero. There the scene is squeezed into
 * a short box (the drawn board's words came out about 7px on a phone) and on a laptop
 * the drawn post stands behind the card, so the hero draws its scene with
 * `sign={false}` and stands this sign in a corner of the picture instead. It is still
 * part of the picture: put it inside the hero's aria-hidden art. White board pointing
 * right, the place's name in its deep colour, a wooden post (as the mock-up's `.sign`).
 */
export function PlaceSign({ family, className = '' }: { family: TopicFamily; className?: string }) {
  return (
    <span className={`flex flex-col items-start ${className}`.trim()} style={placeVars(family)} data-place-sign={family}>
      <span className="relative flex items-center min-h-[32px] pl-3 pr-1 rounded-l-note bg-card font-display text-label font-bold leading-none whitespace-nowrap text-[color:var(--p-deep)]">
        {PLACE_NAMES[family]}
        <svg viewBox="0 0 13 32" preserveAspectRatio="none" className="absolute left-full top-0 h-full w-[13px]" aria-hidden="true" focusable="false">
          <path d="M0 0 H1 L13 16 L1 32 H0 Z" style={paint('pl-white')} />
        </svg>
      </span>
      <span className="ml-4 w-[5px] h-6 rounded-b-full bg-[color:var(--pl-wood)]" />
    </span>
  );
}

function isFamily(v: string): v is TopicFamily {
  return Object.prototype.hasOwnProperty.call(PLACES, v);
}

/**
 * Which place to draw: a family key (`parts` … `shape`), `tests`, or the family
 * of a topic id. Anything else gets `null`, and the neutral fallback.
 */
export function resolvePlace(family?: string, topic?: string): PlaceKey | null {
  if (family !== undefined) return family === 'tests' || isFamily(family) ? family : null;
  if (topic !== undefined) return topicFamily(topic);
  return null;
}

export interface PlaceSceneProps extends PlaceProps {
  /** A topic family key, or `tests`. Wins over `topic`. */
  family?: string;
  /** A topic id: its family's place is drawn. */
  topic?: string;
}

/** A place picture for a family or topic, or the fallback when there is no scene. */
export default function PlaceScene({ family, topic, ...rest }: PlaceSceneProps) {
  const key = resolvePlace(family, topic);
  if (key !== null && key !== 'tests') return <PlaceFrame art={PLACES[key]} {...rest} />;
  return <PlaceFallback place={key} {...rest} />;
}

/** The emblem of a family (or `tests`, the IPM Summit), as a round badge. */
export function PlaceEmblem({ family, topic, size = 48, label, className }: Pick<PlaceSceneProps, 'family' | 'topic' | 'size' | 'label' | 'className'>) {
  return <PlaceScene family={family} topic={topic} variant="emblem" size={size} label={label} className={className} />;
}

const BOX: Record<Exclude<PlaceVariant, 'emblem'>, readonly [number, number]> = {
  hero: [800, 400],
  card: [420, 180],
  band: [720, 96],
  thumb: [120, 120],
};

/**
 * The fallback for a place with no scene (the tests summit, or a family added
 * later): the family's wash with soft rings and its emblem.
 */
export function PlaceFallback({ place, variant = 'card', label, size = 48, align, className = '' }: PlaceProps & { place: PlaceKey | null }) {
  const clipId = useId().replace(/:/g, '');
  const key = place ?? 'neutral';
  const Motif = place === 'tests' ? SummitMotif : place === null ? NeutralMotif : PLACES[place].Motif;
  const a11y = label ? { role: 'img' as const, 'aria-label': label } : { 'aria-hidden': true as const, focusable: 'false' as const };
  const common = { 'data-place': key, 'data-variant': variant, 'data-fallback': 'true', style: placeVars(key), ...a11y };

  if (variant === 'emblem') {
    return (
      <svg viewBox="0 0 100 100" width={size} height={size} className={`shrink-0 ${className}`.trim()} {...common}>
        <EmblemDisc clipId={`${clipId}-disc`}>
          <Motif ground />
        </EmblemDisc>
      </svg>
    );
  }

  const [w, h] = BOX[variant];
  const e = Math.min(w, h) * (variant === 'band' ? 0.8 : 0.62);
  const cx = variant === 'band' ? w - h * 0.9 : variant === 'hero' && (align ?? 'end') === 'end' ? w * 0.7 : w / 2;
  const cy = h / 2;
  const al = align === 'start' ? 'xMin' : align === 'center' || (align === undefined && variant !== 'hero' && variant !== 'band') ? 'xMid' : 'xMax';
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio={`${al}YMid slice`} className={`${s.svg} ${className}`.trim()} {...common}>
      <rect x={-w} y="0" width={w * 3} height={h} style={paint('p-wash')} />
      <circle cx={cx} cy={cy} r={e * 0.95} style={paint('pl-white', 0.4)} />
      <circle cx={cx} cy={cy} r={e * 0.72} style={paint('pl-white', 0.6)} />
      <svg x={cx - e / 2} y={cy - e / 2} width={e} height={e} viewBox="0 0 100 100">
        <EmblemDisc clipId={`${clipId}-disc`}>
          <Motif ground />
        </EmblemDisc>
      </svg>
    </svg>
  );
}
