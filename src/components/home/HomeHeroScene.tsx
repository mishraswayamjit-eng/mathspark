import PlaceScene from '@/components/places/PlaceScene';
import type { TopicFamily } from '@/data/topicColors';

/**
 * How the hero is laid out in each place below the laptop width (phone and tab).
 *
 * There the whole 800 × 400 scene is squeezed into a short box (358 × 170 on a
 * 390px phone, 336 × 190 at 820px) and its foot is under the card, so the open
 * ground every scene leaves for Sparky at the bottom right is hidden and he would
 * stand in front of the place's second object (the small dot pyramid, the half
 * pie tree, the end stall, the second peak). Each place therefore says where its
 * small Sparky stands, picked so that at 390 and 820 he covers none of its
 * objects, the landmark stays clear and the star pin still reads.
 *
 *   sparky  position classes for his 60px box (the hero adds `lap:hidden`)
 *   scene   the scene's box, only when the place must be cropped from the right
 *           instead of the left on a tab (the market: its left corner is the only
 *           open paving). Every class here is undone from `lap`, where the
 *           scene fills the hero exactly as before.
 *
 * Laptop is untouched: there the big Sparky stands in the scene's open ground.
 */
export const HERO_SPOTS: Readonly<Record<TopicFamily, { sparky: string; scene?: string }>> = {
  // Balance Bay: on the sandy point right of the lighthouse, in front of its two
  // little rocks (a step in from the edge so they sit wholly behind him rather
  // than peeking out beside him; there is no clear sand at this size).
  algebra: { sparky: 'right-2 bottom-[22px] tab:right-3' },
  // Fraction Orchard: in front of the fence, between the small trees on the left.
  parts: { sparky: 'left-[10%] bottom-[22px] tab:left-0.5' },
  // Dot Dunes: on a phone in the open dune left of the small pyramids; on a tab
  // on the dune at the right, a little lower so the big pyramid stays clear.
  number: { sparky: 'left-0 bottom-[22px] tab:left-auto tab:right-0.5 tab:bottom-[15px]' },
  // Mixing Market: on the paving left of the handcart. On a tab the scene keeps
  // its left edge (the end stall is cut at the right instead).
  comparing: {
    sparky: 'left-0.5 bottom-[22px]',
    scene: 'absolute inset-y-0 left-0 min-w-full aspect-[2/1] lap:right-0 lap:min-w-0 lap:aspect-auto',
  },
  // Shape Peaks: in the valley of the pale far hills, left of the pine.
  shape: { sparky: 'left-0.5 bottom-[22px]' },
};

/** The scene behind the hero card for a topic family. Decoration only. */
export function heroScene(family: TopicFamily) {
  const scene = <PlaceScene family={family} variant="hero" className="absolute inset-0" />;
  const box = HERO_SPOTS[family].scene;
  return box ? <div className={box}>{scene}</div> : scene;
}
