'use client';

import PlaceScene from '@/components/places/PlaceScene';
import { useLook } from '@/lib/look/LookProvider';

// A strip of the topic's place across the top of a card (the Adventure look's
// session-end card: design/looks/world/session-end.html). A shared look part, so
// a screen puts it in without naming a look:
//
//   <PlaceBanner topic={topicId} className="-mx-5 -mt-5 w-[calc(100%+40px)]" />
//
// Adventure: the place's `band` picture, rounded at the top like the card, 96px
// tall (120px from `tab`). Notebook: nothing at all, so the card is exactly as
// before. Pure decoration: hidden from screen readers (the card's own heading
// and topic name say what it is). No topic: nothing either.

export interface PlaceBannerProps {
  /** The topic id; its family's place is drawn. */
  topic?: string;
  /** Placement, usually negative margins so the strip runs to the card's edges. */
  className?: string;
}

export default function PlaceBanner({ topic, className = '' }: PlaceBannerProps) {
  const { look } = useLook();
  if (look !== 'world' || !topic) return null;
  return (
    <div aria-hidden="true" data-place-banner="" className={`relative h-[96px] tab:h-[120px] overflow-hidden rounded-t-card ${className}`.trim()}>
      <PlaceScene topic={topic} variant="band" className="absolute inset-0" />
    </div>
  );
}
