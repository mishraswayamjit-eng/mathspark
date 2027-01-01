import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import ListRow, { StatusPill } from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';
import Sparky from '@/components/Sparky';
import type { ExamReadyView } from '@/lib/examReady';
import {
  BAND_CHILD_LINE,
  BAND_LABEL,
  CHILD_ALL_DONE,
  CHILD_ALL_DONE_ACTION,
  CHILD_TITLE,
  CHILD_UNAVAILABLE,
  childCelebration,
  childNextHeading,
  childReason,
} from '@/lib/examReady/copy';

// The child's exam-readiness card on Progress (src/lib/examReady). In order:
// what is going well, the band on a five-step meter (never the figure: a child
// reads "43" as a mark), then the next three topics, each a link to its topic
// page. No hooks, so the dev story page renders it too. Tokens and shared parts
// only, so it comes out right in every look.

const STEPS = 5;

/** Five short meters, `filled` of them indigo. */
function StepMeter({ filled, label }: { filled: number; label: string }) {
  return (
    <div className="flex gap-1.5 mt-3" role="img" aria-label={`${label}: ${filled} of ${STEPS} steps`}>
      {Array.from({ length: STEPS }, (_, i) => (
        <span key={i} className="ui-meter h-3 flex-1">
          {i < filled ? <span className="block h-full bg-action" /> : null}
        </span>
      ))}
    </div>
  );
}

export default function ExamReadyCard({ view }: { view: ExamReadyView }) {
  if (view.status === 'unavailable') {
    return (
      <Card as="section" aria-label={CHILD_TITLE}>
        <SectionTitle size="title" icon="target">{CHILD_TITLE}</SectionTitle>
        <div className="flex items-center gap-3 mt-2" role="status">
          <Sparky mood="thinking" size={48} />
          <p className="text-label text-ink-muted flex-1 min-w-0">{CHILD_UNAVAILABLE}</p>
        </div>
      </Card>
    );
  }

  const startedCount = view.total - view.counts.not_started;
  return (
    <Card as="section" aria-label={CHILD_TITLE}>
      <SectionTitle size="title" icon="target">{CHILD_TITLE}</SectionTitle>

      {/* What is going well comes first. */}
      <p className="text-label text-ink mt-2 flex items-start gap-2">
        <Icon name={view.strong.length > 0 ? 'star' : 'sparkle'} size={24} tone="star" className="shrink-0 mt-0.5" />
        <span className="min-w-0">
          {childCelebration({
            started: view.started,
            strongNames: view.strong.map((t) => t.name),
            startedCount,
            total: view.total,
          })}
        </span>
      </p>

      {view.started && (
        <div className="mt-3">
          <StatusPill label={BAND_LABEL[view.band]} tone="action" />
          <StepMeter filled={view.steps} label={BAND_LABEL[view.band]} />
          <p className="text-label text-ink mt-2">{BAND_CHILD_LINE[view.band]}</p>
        </div>
      )}

      {view.next.length > 0 ? (
        <>
          <h3 className="text-label font-extrabold text-ink mt-4">{childNextHeading(view.started, view.next.length)}</h3>
          <ul className="mt-2 space-y-3" data-testid="exam-ready-next">
            {view.next.map((t) => (
              <li key={t.id}>
                <ListRow href={t.href} topic={t.id} title={t.name} sub={childReason(t)} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="mt-4 space-y-3">
          <p className="text-label text-ink">{CHILD_ALL_DONE}</p>
          <Button href="/test" variant="secondary" full iconEnd="arrow-right">{CHILD_ALL_DONE_ACTION}</Button>
        </div>
      )}
    </Card>
  );
}
