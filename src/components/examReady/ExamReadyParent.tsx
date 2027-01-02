import Card from '@/components/ui/Card';
import SectionTitle from '@/components/ui/SectionTitle';
import TopicSticker from '@/components/ui/TopicSticker';
import type { ExamReadyView } from '@/lib/examReady';
import {
  BAND_LABEL,
  PARENT_ALL_DONE,
  PARENT_FOOTNOTE,
  PARENT_NEXT_HEADING,
  PARENT_OUT_OF,
  PARENT_TITLE,
  PARENT_UNAVAILABLE,
  parentCounts,
  parentExplainer,
  parentNotStarted,
  parentReason,
  parentStrongLine,
} from '@/lib/examReady/copy';

// The exam-readiness section of the parent's report (src/lib/examReady): the
// figure out of 100 and its band, what it is built from, the Strong topics
// first, then the three topics that would help most, with plain counts. Calm
// (no tilt, no doodles), tokens and shared parts only. No hooks.

export default function ExamReadyParent({ view, childName }: { view: ExamReadyView; childName: string }) {
  if (view.status === 'unavailable') {
    return (
      <Card as="section" pad="lg" aria-label={PARENT_TITLE}>
        <SectionTitle as="h2" size="title" icon="target">{PARENT_TITLE}</SectionTitle>
        <p className="text-label text-ink-muted mt-1" role="status">{PARENT_UNAVAILABLE}</p>
      </Card>
    );
  }

  return (
    <Card as="section" pad="lg" aria-label={PARENT_TITLE}>
      <SectionTitle as="h2" size="title" icon="target">{PARENT_TITLE}</SectionTitle>

      {view.started ? (
        <>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-display text-ink leading-none">{view.readiness}</span>
            <span className="text-label text-ink-muted">{`${PARENT_OUT_OF} · ${BAND_LABEL[view.band]}`}</span>
          </p>
          <p className="text-label text-ink-muted mt-2">{parentExplainer(childName, view.total)}</p>
          <p className="text-label text-ink mt-3">{parentCounts(view.counts)}</p>
          {view.strong.length > 0 && (
            <p className="text-label text-ink mt-1">{parentStrongLine(view.strong.map((t) => t.name))}</p>
          )}
        </>
      ) : (
        <p className="text-label text-ink-muted mt-1">{parentNotStarted(childName)}</p>
      )}

      <h3 className="text-label font-extrabold text-ink mt-4">{PARENT_NEXT_HEADING}</h3>
      {view.next.length > 0 ? (
        <ul className="mt-1">
          {view.next.map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-2 min-h-[56px] border-b-2 border-line last:border-b-0">
              <TopicSticker topic={t.id} size="sm" tilt="none" quiet />
              <div className="flex-1 min-w-0">
                <p className="text-label font-bold text-ink [overflow-wrap:anywhere]">{t.name}</p>
                <p className="text-caption text-ink-muted">{parentReason(t)}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-label text-ink-muted mt-1">{PARENT_ALL_DONE}</p>
      )}

      <p className="text-caption text-ink-muted mt-3">{PARENT_FOOTNOTE}</p>
    </Card>
  );
}
