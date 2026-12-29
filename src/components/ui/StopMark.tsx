import Icon from './Icon';
import { topicFamilyClasses, type TopicFamily } from '@/data/topicColors';

// A numbered stop on a route (a lesson topic's level map, a ListRow's `stop`):
// a 48px round mark in one of three states.
//   done   the family colour with a tick (a sticker: white edge, ink ring, hard shadow)
//   next   indigo with a play mark and a soft action halo
//   later  a dashed outline with the number in muted ink ("not yet")
// Decorative: the row or text beside it says the level and its state.
//
//   <StopMark number={3} state="next" />
//   <StopMark number={1} state="done" family="parts" />

export type StopState = 'done' | 'next' | 'later';

export interface StopMarkProps {
  number: number;
  state: StopState;
  /** The family colour of a done stop. Default `number`. */
  family?: TopicFamily;
  className?: string;
}

export default function StopMark({ number, state, family = 'number', className = '' }: StopMarkProps) {
  if (state === 'done') {
    return (
      <span
        className={`w-12 h-12 shrink-0 rounded-full grid place-items-center border-[3px] border-card text-ink shadow-[0_0_0_2px_var(--color-ink),3px_4px_0_2px_var(--color-ink)] [--icon-fill:transparent] ${topicFamilyClasses(family).bg} ${className}`}
        aria-hidden="true"
      >
        <Icon name="check" size={24} />
      </span>
    );
  }
  if (state === 'next') {
    return (
      <span
        className={`w-12 h-12 shrink-0 rounded-full grid place-items-center border-[3px] border-card bg-action text-white shadow-[0_0_0_2px_var(--color-ink),3px_4px_0_2px_var(--color-ink),0_0_0_8px_var(--color-action-soft)] [--icon-fill:transparent] ${className}`}
        aria-hidden="true"
      >
        <Icon name="play" size={22} />
      </span>
    );
  }
  return (
    <span
      className={`w-12 h-12 shrink-0 rounded-full grid place-items-center bg-card border-2 border-dashed border-ink-muted font-display text-title text-ink-muted ${className}`}
      aria-hidden="true"
    >
      {number}
    </span>
  );
}
