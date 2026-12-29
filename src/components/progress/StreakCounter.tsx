import { getStreakMilestone } from '@/lib/dailyChallenge';
import Icon from '@/components/ui/Icon';

interface StreakCounterProps {
  /** Days practised in a row, as the server counts them (the same number Home shows). */
  days: number;
  /** Compact mode for inline display (no milestone text). */
  compact?: boolean;
}

export default function StreakCounter({ days, compact }: StreakCounterProps) {
  const milestone = getStreakMilestone(days);

  if (compact) {
    return (
      <div className="flex items-center gap-1.5" aria-label={`${days} day streak`}>
        <Icon name="streak" size={22} tone="star" className="text-ink" />
        <span className="text-label font-extrabold text-ink">{days}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 bg-card rounded-card px-4 py-3 border-2 border-star w-full">
      <Icon name="streak" size={36} tone="star" className="shrink-0 text-ink" />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-1.5">
          <span className="text-heading font-extrabold text-ink">{days}</span>
          <span className="text-label font-bold text-ink-muted">day streak</span>
        </div>
        {milestone && (
          <p className="text-caption font-bold text-ink-muted mt-0.5 truncate">{milestone}</p>
        )}
      </div>
    </div>
  );
}
