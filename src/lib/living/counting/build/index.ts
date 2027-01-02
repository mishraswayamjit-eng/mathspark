/**
 * The counting board's generator: a scene for each shape (range, slots, pages, hunt,
 * greatest, pairs), or null when the board cannot teach the question truthfully. Pure; client-safe.
 */

import type { CountScene } from '../types';
import { Refuse } from '../words';
import { buildGreatest, type GreatestInput } from './greatest';
import { buildHunt, type HuntInput } from './hunt';
import { buildPages, type PagesInput } from './pages';
import { buildPairs, type PairsInput } from './pairs';
import { buildRange, type RangeInput } from './range';
import { buildSlots, type SlotsInput } from './slots';

export type CountInput = RangeInput | SlotsInput | PagesInput | HuntInput | GreatestInput | PairsInput;
export type { RangeInput, SlotsInput, PagesInput, HuntInput, GreatestInput, PairsInput };

function build(input: CountInput): CountScene {
  switch (input.shape) {
    case 'range': return buildRange(input);
    case 'slots': return buildSlots(input);
    case 'pages': return buildPages(input);
    case 'hunt': return buildHunt(input);
    case 'greatest': return buildGreatest(input);
    case 'pairs': return buildPairs(input);
  }
}

/** The scene, or null when the board refuses. */
export function buildCountScene(input: CountInput): CountScene | null {
  try {
    return build(input);
  } catch (e) {
    if (e instanceof Refuse) return null;
    throw e;
  }
}

/** Why the board refuses this input (for tests and the gallery), or null when it builds. */
export function whyNotCount(input: CountInput): string | null {
  try {
    build(input);
    return null;
  } catch (e) {
    if (e instanceof Refuse) return e.message;
    throw e;
  }
}
