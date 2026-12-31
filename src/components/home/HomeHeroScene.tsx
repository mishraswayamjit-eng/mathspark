import PlaceScene from '@/components/places/PlaceScene';
import type { TopicFamily } from '@/data/topicColors';

/** The scene behind the hero card for a topic family. Decoration only. */
export function heroScene(family: TopicFamily) {
  return <PlaceScene family={family} variant="hero" className="absolute inset-0" />;
}
