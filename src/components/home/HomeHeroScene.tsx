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
 *   scene   the scene's box, only when a place must be cropped differently on a
 *           tab (the market: its left corner is its only open paving). Undone
 *           from `lap`, where the scene fills the hero exactly as before.
 *
 * Between those widths (a 700-780px tab, a phone wider than 430px) the crop
 * differs and a spot may touch an object; 390 and 820 are the checked widths.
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
  // Mixing Market: on the paving left of the handcart. On a tab the scene's box
  // runs 44px past the hero's right edge, so the end stall (the scene's last 93
  // of 800 units at the tab height) is cut there and the open paving at the left
  // edge comes into view; the middle stall and its sign stay whole.
  comparing: {
    sparky: 'left-0.5 bottom-[22px]',
    scene: 'absolute inset-0 tab:-right-[44px] lap:right-0',
  },
  // Shape Peaks: in the valley of the pale far hills, left of the pine.
  shape: { sparky: 'left-0.5 bottom-[22px]' },
};

/**
 * The scene behind the hero card for a topic family, without its drawn signpost (the
 * hero stands a PlaceSign in its corner: HomeHeroAdventure). Decoration only.
 */
export function heroScene(family: TopicFamily) {
  const scene = <PlaceScene family={family} variant="hero" sign={false} className="absolute inset-0" />;
  const box = HERO_SPOTS[family].scene;
  return box ? <div className={box}>{scene}</div> : scene;
}
