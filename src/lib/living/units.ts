/**
 * The fixed unit facts shared by the ratio table ('ratio') and the unit ladder ('ladder')
 * (design/living-maths/boards/ratio-table-unit-ladder.md). Every factor a scene uses to
 * change a unit comes from here, so a check can say "this fact is true" by looking it up.
 *
 * Ladders: one per family, big units at the top. `steps[i]` is how many of rung i + 1 make
 * one of rung i (1 km = 1000 m). Count facts: a dozen, a gross, a score, a week, a day, an
 * hour, a minute, a decalitre (a fact chip only: never a ladder rung, it is not on the
 * Grade 5 ladder) and the metric facts the ladders also hold.
 *
 * Pure data and lookups. Client-safe.
 */

export type Family = 'length' | 'mass' | 'capacity' | 'time';
export type UnitId = 'km' | 'm' | 'cm' | 'mm' | 'kg' | 'g' | 'l' | 'ml' | 'h' | 'min' | 's';

export interface Rung {
  unit: UnitId;
  /** As written on the board: "cm", "litre". */
  short: string;
  /** Spoken, plural: "centimetres". */
  said: string;
  /** Spoken, one: "centimetre". */
  saidOne: string;
}

export interface Ladder {
  family: Family;
  rungs: Rung[];
  steps: number[];
  /** What stays the same when the unit changes: "length", "weight", "amount", "time". */
  measure: string;
}

const R = (unit: UnitId, short: string, said: string, saidOne: string): Rung => ({ unit, short, said, saidOne });

export const LADDERS: Readonly<Record<Family, Ladder>> = {
  length: {
    family: 'length',
    measure: 'length',
    rungs: [R('km', 'km', 'kilometres', 'kilometre'), R('m', 'm', 'metres', 'metre'), R('cm', 'cm', 'centimetres', 'centimetre'), R('mm', 'mm', 'millimetres', 'millimetre')],
    steps: [1000, 100, 10],
  },
  mass: {
    family: 'mass',
    measure: 'weight',
    rungs: [R('kg', 'kg', 'kilograms', 'kilogram'), R('g', 'g', 'grams', 'gram')],
    steps: [1000],
  },
  capacity: {
    family: 'capacity',
    measure: 'amount',
    rungs: [R('l', 'litre', 'litres', 'litre'), R('ml', 'ml', 'millilitres', 'millilitre')],
    steps: [1000],
  },
  time: {
    family: 'time',
    measure: 'time',
    rungs: [R('h', 'hour', 'hours', 'hour'), R('min', 'min', 'minutes', 'minute'), R('s', 's', 'seconds', 'second')],
    steps: [60, 60],
  },
};

export function familyOf(u: UnitId): Family {
  for (const f of Object.keys(LADDERS) as Family[]) if (LADDERS[f].rungs.some((r) => r.unit === u)) return f;
  throw new Error('Unknown unit ' + u);
}

export function rungOf(u: UnitId): Rung {
  return LADDERS[familyOf(u)].rungs.find((r) => r.unit === u) as Rung;
}

/** Index of a unit on its family's ladder (0 = the biggest). */
export function rungIndex(u: UnitId): number {
  return LADDERS[familyOf(u)].rungs.findIndex((r) => r.unit === u);
}

/** How many of `small` make one `big` (1 km = 100000 cm), or null when they are not on one ladder or big is not bigger. */
export function factorBetween(big: UnitId, small: UnitId): number | null {
  const f = familyOf(big);
  if (familyOf(small) !== f) return null;
  const a = rungIndex(big);
  const b = rungIndex(small);
  if (a >= b) return null;
  return LADDERS[f].steps.slice(a, b).reduce((p, s) => p * s, 1);
}

/** The words a lesson uses for a unit: "mm", "millimetres", "litre", "l", "hr". */
const WORDS: Array<[RegExp, UnitId]> = [
  [/^(mm|millimetres?|millimeters?)$/i, 'mm'],
  [/^(cm|centimetres?|centimeters?)$/i, 'cm'],
  [/^(km|kilometres?|kilometers?)$/i, 'km'],
  [/^(m|metres?|meters?)$/i, 'm'],
  [/^(kg|kilograms?|kgs)$/i, 'kg'],
  [/^(g|gm|gms|grams?)$/i, 'g'],
  [/^(ml|millilitres?|milliliters?)$/i, 'ml'],
  [/^(l|litres?|liters?)$/i, 'l'],
  [/^(h|hr|hrs|hours?)$/i, 'h'],
  [/^(min|mins|minutes?)$/i, 'min'],
  [/^(s|sec|secs|seconds?)$/i, 's'],
];

export function unitFromWord(word: string): UnitId | null {
  const w = word.trim();
  for (const [re, u] of WORDS) if (re.test(w)) return u;
  return null;
}

/** A unit pattern for regular expressions (longest words first). */
export const UNIT_WORD = '(millimetres?|millimeters?|centimetres?|centimeters?|kilometres?|kilometers?|metres?|meters?|kilograms?|grams?|millilitres?|milliliters?|litres?|liters?|hours?|minutes?|seconds?|mm|cm|km|kg|gm|ml|m|g|l)';

export type UnitFactId =
  | 'dozen' | 'gross' | 'score' | 'week' | 'day' | 'hour' | 'minute' | 'decalitre'
  | 'litre' | 'kilogram' | 'kilometre' | 'metre' | 'centimetre';

export interface UnitFact {
  /** As written on a chip: "1 dozen = 12". */
  text: string;
  factor: number;
  /** Spoken: "a dozen is 12". */
  said: string;
  /** The big thing, one of it ("dozen"); the small thing it is made of ("" for a plain count). */
  big: string;
  small: string;
}

export const UNIT_FACTS: Readonly<Record<UnitFactId, UnitFact>> = {
  dozen: { text: '1 dozen = 12', factor: 12, said: 'a dozen is 12', big: 'dozen', small: '' },
  gross: { text: '1 gross = 144', factor: 144, said: 'a gross is 144', big: 'gross', small: '' },
  score: { text: '1 score = 20', factor: 20, said: 'a score is 20', big: 'score', small: '' },
  week: { text: '1 week = 7 days', factor: 7, said: 'a week is 7 days', big: 'week', small: 'days' },
  day: { text: '1 day = 24 hours', factor: 24, said: 'a day is 24 hours', big: 'day', small: 'hours' },
  hour: { text: '1 hour = 60 minutes', factor: 60, said: 'an hour is 60 minutes', big: 'hour', small: 'minutes' },
  minute: { text: '1 minute = 60 seconds', factor: 60, said: 'a minute is 60 seconds', big: 'minute', small: 'seconds' },
  decalitre: { text: '1 decalitre = 10 litres', factor: 10, said: 'a decalitre is 10 litres', big: 'decalitre', small: 'litres' },
  litre: { text: '1 litre = 1000 ml', factor: 1000, said: 'a litre is 1000 millilitres', big: 'litre', small: 'millilitres' },
  kilogram: { text: '1 kg = 1000 g', factor: 1000, said: 'a kilogram is 1000 grams', big: 'kilogram', small: 'grams' },
  kilometre: { text: '1 km = 1000 m', factor: 1000, said: 'a kilometre is 1000 metres', big: 'kilometre', small: 'metres' },
  metre: { text: '1 m = 100 cm', factor: 100, said: 'a metre is 100 centimetres', big: 'metre', small: 'centimetres' },
  centimetre: { text: '1 cm = 10 mm', factor: 10, said: 'a centimetre is 10 millimetres', big: 'centimetre', small: 'millimetres' },
};

/** Every factor a unit fact or a ladder step can give: numbers a scene may say without writing them. */
export const UNIT_FACTORS: ReadonlySet<number> = new Set([
  ...Object.values(UNIT_FACTS).map((f) => f.factor),
  ...Object.values(LADDERS).flatMap((l) => l.steps),
]);

/** The fact card for one ladder step: "1 m = 100 cm". */
export function stepFact(family: Family, step: number): string {
  const l = LADDERS[family];
  return `1 ${l.rungs[step].short} = ${l.steps[step]} ${l.rungs[step + 1].short}`;
}
