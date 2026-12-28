'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import ListRow, { StatusPill } from '@/components/ui/ListRow';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { Note, OpenChevron } from '@/components/lesson/learnParts';
import ConceptItemView from '@/components/concept-trainer/ConceptItemView';
import { logError } from '@/lib/logger';
import type { ConceptTrainer } from '@/types/conceptTrainer';

export default function ConceptTrainerRunner() {
  const params = useParams();
  const slug = String(params.slug);

  const [trainer, setTrainer] = useState<ConceptTrainer | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [openModule, setOpenModule] = useState<number | null>(0);
  // Currently-open item: [moduleIndex, itemIndex] or null for the list view.
  const [active, setActive] = useState<[number, number] | null>(null);

  useEffect(() => {
    fetch(`/api/concept-trainers/${slug}`)
      .then((r) => {
        if (!r.ok) { setNotFound(true); return null; }
        return r.json();
      })
      .then((d: ConceptTrainer | null) => { if (d) setTrainer(d); })
      .catch((err) => { logError('[concept-trainer] fetch', err); setNotFound(true); })
      .finally(() => setLoading(false));
  }, [slug]);

  // ── Loading / not-found ─────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="Concept Trainer" backHref="/learn/concept-trainer" backLabel="Back" />
        <div className="max-w-lg mx-auto px-4 pt-5">
          <LoadingState rows={4} label="Getting the trainer ready" />
        </div>
      </div>
    );
  }

  if (notFound || !trainer) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="Concept Trainer" backHref="/learn/concept-trainer" backLabel="Back" />
        <div className="max-w-lg mx-auto px-4 pt-5">
          <EmptyState
            mood="thinking"
            title="This trainer isn't available yet."
            action={{ label: 'Back to trainers', href: '/learn/concept-trainer' }}
          />
        </div>
      </div>
    );
  }

  // ── Item view ───────────────────────────────────────────────────────────
  if (active) {
    const [mi, ii] = active;
    const mod = trainer.modules[mi];
    const item = mod.items[ii];
    const hasNext = ii + 1 < mod.items.length;
    return (
      <div className="min-h-screen bg-paper">
        <PageHeader title={trainer.title} onBack={() => setActive(null)} backLabel="Back to list" />
        {/* Keyed so each item starts fresh: no picks or open hints carried over from the last one. */}
        <ConceptItemView
          key={`${mod.code}:${item.code}`}
          module={mod}
          item={item}
          index={ii + 1}
          total={mod.items.length}
          onBack={() => setActive(null)}
          onNext={hasNext ? () => { setActive([mi, ii + 1]); window.scrollTo(0, 0); } : null}
        />
      </div>
    );
  }

  // ── Module accordion (list) ─────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title={trainer.title} backHref="/learn/concept-trainer" backLabel="Back" />

      <div className="max-w-lg mx-auto px-4 pt-5">
        <p className="text-label text-ink-muted mb-4">
          {trainer.modules.length} modules — each trains one way of thinking about{' '}
          {trainer.concept.toLowerCase()}.
        </p>

        <div className="space-y-3">
          {trainer.modules.map((mod, mi) => {
            const isOpen = openModule === mi;
            return (
              <Card key={mod.code} pad="none" className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenModule(isOpen ? null : mi)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left min-h-[64px]"
                >
                  <span className="w-12 h-12 rounded-tile border-2 border-line bg-soft text-ink flex items-center justify-center font-display text-title shrink-0" aria-hidden="true">
                    {mod.number}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-display text-title text-ink">{mod.title}</span>
                    {mod.skill && (
                      <span className="block text-label text-ink-muted">{mod.skill}</span>
                    )}
                  </span>
                  {mod.level && <StatusPill label={mod.level} />}
                  <OpenChevron open={isOpen} />
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 border-t-2 border-line pt-3 space-y-3">
                    {mod.rule && (
                      <Note emoji="📏">{mod.rule}</Note>
                    )}
                    <ul className="space-y-2">
                      {mod.items.map((item, ii) => (
                        <li key={item.code}>
                          <ListRow onClick={() => setActive([mi, ii])} title={`${ii + 1}. ${item.title}`} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
