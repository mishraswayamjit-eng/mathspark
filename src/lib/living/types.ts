/**
 * Living Maths: scenes where the maths moves instead of being rewritten.
 *
 * A scene is a list of steps. Each step shows one line of maths as a row of
 * tokens. Every token has a stable id, so between two steps the player can
 * tell which tokens stayed (they glide to their new place), which are new
 * (they are born from the tokens they came from, e.g. 12x out of 4 and 3x)
 * and which went away (they fly into the token they became, or dissolve).
 *
 * The maths in a scene is checked offline by the unit tests (every line true
 * at the answer, every line with the same single solution). Nothing here
 * grades a child or touches XP or mastery.
 */

/** A signed term: "3x", "− 5", "+ 14". A leading "+" is not shown. */
export interface TermToken {
  kind: 'term';
  id: string;
  sign: '+' | '−';
  /** The term without its sign: "3x", "5", "x", "49". */
  body: string;
}

/** A bracket, the equals sign. */
export interface MarkToken {
  kind: 'open' | 'close' | 'equals';
  id: string;
  /** Only on a bracket with no number in front: the sign written before it, "x + (x + 5)". */
  sign?: '+' | '−';
}

/** A fraction written with a bar: "7x over 7". Signs are not used inside. */
export interface FracToken {
  kind: 'frac';
  id: string;
  sign: '+' | '−';
  num: string;
  den: string;
}

export type Token = TermToken | MarkToken | FracToken;

/** What the balance scale beside the equation does during a step. */
export type ScaleMove =
  | 'settle'   // both sides changed by the same amount: a small wobble, then level
  | 'still';   // nothing happened to the balance

/** A child's turn: tap one of the choices. */
export interface StepAsk {
  prompt: string;
  choices: string[];
  /** Index of the choice that works. */
  answer: number;
  /** Said after a choice that doesn't work, before carrying on. Never "wrong". */
  ifNot: string;
  /** A reply for one particular choice, said instead of `ifNot`. Never "wrong". */
  replies?: Record<number, string>;
  /**
   * What the balance shows after a choice that doesn't work, by choice index:
   * 'left' or 'right' is the pan that drops.
   */
  tips?: Record<number, 'left' | 'right'>;
}

export interface Step {
  /** The line this step shows, written out. The tests check it matches the tokens. */
  text: string;
  tokens: Token[];
  /** What Sparky says while the step plays: spoken words, no symbols. */
  say: string;
  /** Tokens to light up (everything else dims). Empty or absent: nothing is dimmed. */
  focus?: string[];
  /** New tokens born from earlier ones: new id → ids it came from. */
  from?: Record<string, string[]>;
  /** Tokens that go away into a new one: old id → new id. Others just dissolve. */
  into?: Record<string, string>;
  /** Tokens whose sign changes in this step: the sign turns over as it moves. */
  flips?: string[];
  /** An arc drawn over the previous line before the move, from one token to others. */
  arc?: { from: string; to: string[] };
  scale?: ScaleMove;
  /** Stop before this step plays and let the child choose. */
  ask?: StepAsk;
  /** Ring the whole line: the answer. */
  ring?: boolean;
}

export interface Scene {
  id: string;
  title: string;
  /** The letter and its value at the answer, for the truth check. */
  check: { variable: string; value: number };
  steps: Step[];
}
