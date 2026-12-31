'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import ListRow, { StatusPill } from '@/components/ui/ListRow';
import TopicSticker from '@/components/ui/TopicSticker';
import { WidePage } from '@/components/ui/PageColumn';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { CardGrid, ExpandCard, InfoBox, LearnSubPage, SparkyIntro } from '@/components/lesson/learnParts';
import { trainerLook } from '@/components/lesson/learnLooks';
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
      <WidePage className="min-h-screen max-w-[1240px] pb-24 tab:pb-12">
        <PageHeader title="Concept trainer" backHref="/learn/concept-trainer" backLabel="Back" />
        <div className="px-4 pt-5 tab:pt-1 lap:max-w-[calc(100%-352px)]">
          <LoadingState rows={4} label="Getting the trainer ready" />
        </div>
      </WidePage>
    );
  }

  if (notFound || !trainer) {
    return (
      <WidePage className="min-h-screen pb-24 tab:pb-12">
        <PageHeader title="Concept trainer" backHref="/learn/concept-trainer" backLabel="Back" />
        <div className="px-4 pt-5 tab:pt-1 max-w-[560px]">
          <EmptyState
            mood="thinking"
            title="This trainer isn't available yet."
            action={{ label: 'Back to trainers', href: '/learn/concept-trainer' }}
          />
        </div>
      </WidePage>
    );
  }

  // ── Item view ───────────────────────────────────────────────────────────
  if (active) {
    const [mi, ii] = active;
    const mod = trainer.modules[mi];
    const item = mod.items[ii];
    const hasNext = ii + 1 < mod.items.length;
    return (
      <WidePage className="min-h-screen pb-6 tab:pb-10">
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
      </WidePage>
    );
  }

  // ── Module accordion (list) ─────────────────────────────────────────────
  const look = trainerLook(slug);
  return (
    <LearnSubPage
      title={trainer.title}
      backHref="/learn/concept-trainer"
      backLabel="Back"
      intro={
        <SparkyIntro
          mood="thinking"
          title="Pick a module"
          line={`${trainer.modules.length} modules — each trains one way of thinking about ${trainer.concept.toLowerCase()}.`}
        />
      }
    >
      <CardGrid>
        {trainer.modules.map((mod, mi) => {
          const isOpen = openModule === mi;
          return (
            <ExpandCard
              key={mod.code}
              open={isOpen}
              onToggle={() => setOpenModule(isOpen ? null : mi)}
              lead={
                <span className="relative inline-grid">
                  <TopicSticker family={look.family} icon={look.icon} size="sm" />
                  <span className="absolute -bottom-1.5 -right-2 min-w-[26px] h-[26px] px-1 rounded-full bg-card border-2 border-[color:var(--color-sticker-edge)] grid place-items-center font-display text-label text-ink" aria-hidden="true">
                    {mod.number}
                  </span>
                </span>
              }
              meta={mod.level ? <StatusPill label={mod.level} /> : undefined}
              title={mod.title}
              sub={mod.skill || undefined}
            >
              {mod.skill ? <p className="text-body text-ink-muted">{mod.skill}</p> : null}
              {mod.rule && (
                <InfoBox icon="measure" label="The rule">{mod.rule}</InfoBox>
              )}
              <ul className="space-y-2">
                {mod.items.map((item, ii) => (
                  <li key={item.code}>
                    <ListRow onClick={() => setActive([mi, ii])} title={`${ii + 1}. ${item.title}`} />
                  </li>
                ))}
              </ul>
            </ExpandCard>
          );
        })}
      </CardGrid>
    </LearnSubPage>
  );
}
