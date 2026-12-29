'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import ListRow from '@/components/ui/ListRow';
import IconButton from '@/components/ui/IconButton';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { masteryBand, type MasteryBand } from '@/lib/masteryBand';
import { SparkyIntro, FilterChip, FilterRow, Note, OpenChevron } from '@/components/lesson/learnParts';
import { logError } from '@/lib/logger';
import { useStudentGrade } from '@/components/lesson/useStudentGrade';

// ── Types ─────────────────────────────────────────────────────────────────────

interface ConceptNode {
  id: string;
  name: string;
  domain: string;
  domainIsland: string;
  icon: string;
  color: string;
  x: number;
  y: number;
  size: number;
  gradeRange: number[];
  difficulty: number;
  questionCount: number;
  status: string;
  glowOnMastery: boolean;
  // from dependency-graph merge
  description?: string;
  linkedFlashcardIds?: string[];
  linkedDrillTopic?: string | null;
  estimatedMinutesToMaster?: number;
  masteryThreshold?: number;
}

interface ConceptEdge {
  source: string;
  target: string;
  type: string;
  style?: string;
}

interface DomainMeta {
  name: string;
  island: string;
  description: string;
}

interface ConceptLinks {
  practice: { url: string; label: string } | null;
  flashcard: { url: string; label: string } | null;
  example: { url: string; label: string } | null;
}

interface ConceptProgress {
  mastery: string;
  attempted: number;
  correct: number;
  accuracy: number;
  difficultyBreakdown: { easy: number; medium: number; hard: number };
}

interface ConceptFlashcardProgress {
  totalCards: number;
  cardsSeen: number;
  avgBox: number;
}

interface ConceptDetail {
  concept: ConceptNode;
  prerequisites: { id: string; name: string; type: string }[];
  dependents: { id: string; name: string; type: string }[];
  links?: ConceptLinks;
  progress?: ConceptProgress | null;
  flashcardProgress?: ConceptFlashcardProgress | null;
  studentGrade?: number | null;
}

// ── Difficulty label ──────────────────────────────────────────────────────────

function diffLabel(d: number): string {
  if (d <= 1) return 'Easy';
  if (d <= 2) return 'Medium';
  if (d <= 3) return 'Hard';
  return 'Expert';
}

// ── Progress Ring SVG ─────────────────────────────────────────────────────────

/** A ring filled to the child's accuracy, in the colour of its mastery band. */
function ProgressRing({ accuracy, band, size = 64 }: { accuracy: number; band: MasteryBand; size?: number }) {
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (accuracy / 100) * circumference;

  return (
    <svg width={size} height={size} className={`shrink-0 ${band.text}`} role="img" aria-label={`${accuracy}% right`}>
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        fill="none" className="stroke-line" strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        fill="none" stroke="currentColor" strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x={size / 2} y={size / 2}
        textAnchor="middle" dominantBaseline="central"
        className="text-caption"
        fill="currentColor"
        aria-hidden="true"
      >
        {accuracy}%
      </text>
    </svg>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ConceptMapPage() {
  const searchParams = useSearchParams();
  const [nodes, setNodes] = useState<ConceptNode[]>([]);
  const [edges, setEdges] = useState<ConceptEdge[]>([]);
  const [domains, setDomains] = useState<Record<string, DomainMeta>>({});
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);
  const [expandedDomain, setExpandedDomain] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConceptDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  // The child's grade from the app shell (null for a moment when it is not known yet).
  const studentGrade = useStudentGrade();
  // False until the starting grade has been chosen; the map is not fetched before then.
  const [ready, setReady] = useState(false);
  // The ?open= deep link opens its concept once, not again on every grade change.
  const openedDeepLinkRef = useRef<string | null>(null);

  // Lock body scroll when detail sheet is open
  useEffect(() => {
    if (detail || detailLoading) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [detail, detailLoading]);

  // The map opens on the child's own grade. Chosen once; after that the chips are in charge.
  useEffect(() => {
    if (ready || studentGrade === null) return;
    setSelectedGrade(studentGrade);
    setReady(true);
  }, [ready, studentGrade]);

  // Fetch map data
  useEffect(() => {
    if (!ready) return;
    let live = true;
    const qs = selectedGrade ? `?grade=${selectedGrade}` : '';
    setLoading(true);
    setFetchError(false);
    fetch(`/api/concept-map${qs}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => {
        // A later grade choice has started its own fetch: this answer is stale.
        if (!live) return;
        setNodes(data.nodes ?? []);
        setEdges(data.edges ?? []);
        if (data.meta?.domains) setDomains(data.meta.domains);
      })
      .catch((err) => { if (!live) return; logError('[fetch]', err); setFetchError(true); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [ready, selectedGrade]);

  // Fetch concept detail
  const openDetail = useCallback((id: string) => {
    setDetailLoading(true);
    fetch(`/api/concept-map?id=${encodeURIComponent(id)}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => setDetail(data))
      .catch((err) => logError('[fetch]', err))
      .finally(() => setDetailLoading(false));
  }, []);

  // Deep link: ?open=CN_XXX auto-opens the concept detail sheet
  useEffect(() => {
    const openId = searchParams.get('open');
    if (openId && !loading && openedDeepLinkRef.current !== openId) {
      openedDeepLinkRef.current = openId;
      openDetail(openId);
    }
  }, [searchParams, loading, openDetail]);

  // Group nodes by domain
  const grouped = new Map<string, ConceptNode[]>();
  for (const n of nodes) {
    const list = grouped.get(n.domain);
    if (list) list.push(n);
    else grouped.set(n.domain, [n]);
  }

  // Stats
  const totalNodes = nodes.length;
  const domainCount = grouped.size;

  // Edge counts per node (for showing connectivity)
  const edgeCounts = new Map<string, number>();
  for (const e of edges) {
    edgeCounts.set(e.source, (edgeCounts.get(e.source) ?? 0) + 1);
    edgeCounts.set(e.target, (edgeCounts.get(e.target) ?? 0) + 1);
  }

  const grades = [2, 3, 4, 5, 6, 7, 8, 9];

  const closeSheet = () => { setDetail(null); setDetailLoading(false); };

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title="Concept map"
        subtitle={<>{totalNodes} concepts &middot; {domainCount} domains &middot; {edges.length} connections</>}
        backHref="/learn"
        backLabel="Back"
      />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        <SparkyIntro
          title="Explore the maths universe!"
          line="Each island is a maths domain. Tap to explore concepts and see how they connect!"
        />

        {/* Grade filter */}
        <FilterRow label="Grade" scroll>
          <FilterChip selected={selectedGrade === null} onClick={() => setSelectedGrade(null)}>
            All grades
          </FilterChip>
          {grades.map((g) => (
            <FilterChip key={g} selected={selectedGrade === g} onClick={() => setSelectedGrade(g)}>
              Grade {g}
            </FilterChip>
          ))}
        </FilterRow>

        {/* Loading */}
        {loading && <LoadingState rows={4} shape="card" label="Getting the concept map ready" />}

        {/* Domain islands */}
        {!loading && grouped.size > 0 && (
          <ul className="space-y-3">
            {Array.from(grouped.entries()).map(([domain, domainNodes]) => {
              const meta = domains[domain];
              const isExpanded = expandedDomain === domain;
              const connectionCount = domainNodes.reduce((sum, n) => sum + (edgeCounts.get(n.id) ?? 0), 0);

              return (
                <Card key={domain} as="li" pad="none" className="overflow-hidden">
                  {/* Island header */}
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedDomain(isExpanded ? null : domain)}
                    className="w-full px-4 py-3 min-h-[64px] flex items-center gap-3 text-left active:bg-soft transition-colors"
                  >
                    <span className="w-12 h-12 rounded-tile border-2 border-line bg-soft flex items-center justify-center text-2xl shrink-0" aria-hidden="true">
                      {meta?.name?.split(' ')[0] ?? '📘'}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-display text-title text-ink">
                        {meta?.island ?? domain}
                      </span>
                      {meta?.description ? (
                        <span className="block text-label text-ink-muted">{meta.description}</span>
                      ) : null}
                      <span className="flex items-center gap-2 flex-wrap mt-1.5">
                        <span className="ui-chip">
                          {isExpanded ? 'Hide concepts' : `Show ${domainNodes.length} concepts`}
                        </span>
                        <span className="text-caption text-ink-muted">
                          {connectionCount} links
                        </span>
                      </span>
                    </span>
                    <OpenChevron open={isExpanded} />
                  </button>

                  {/* Expanded: concept nodes */}
                  {isExpanded && (
                    <ul className="px-4 pb-4 pt-3 space-y-2 border-t-2 border-line animate-fade-in">
                      {domainNodes
                        .sort((a, b) => a.difficulty - b.difficulty || a.gradeRange[0] - b.gradeRange[0])
                        .map((node) => (
                          <li key={node.id}>
                            <ListRow
                              onClick={() => openDetail(node.id)}
                              emoji={node.icon}
                              title={node.name}
                              sub={`${diffLabel(node.difficulty)} · Grade ${node.gradeRange[0]}-${node.gradeRange[node.gradeRange.length - 1]}${
                                node.questionCount > 0 ? ` · ${node.questionCount} Qs` : ''
                              }`}
                            />
                          </li>
                        ))}
                    </ul>
                  )}
                </Card>
              );
            })}
          </ul>
        )}

        {/* Could not load */}
        {!loading && fetchError && (
          <EmptyState
            mood="thinking"
            title="Oops! Sparky tripped over a number"
            line="Could not load the concept map."
            action={{ label: 'Try again', onClick: () => window.location.reload() }}
          />
        )}

        {/* Empty state */}
        {!loading && !fetchError && nodes.length === 0 && (
          <EmptyState
            mood="thinking"
            title="No concepts found for this grade."
            action={{ label: 'Show all grades', onClick: () => setSelectedGrade(null) }}
          />
        )}
      </div>

      {/* ── Concept Detail Sheet ───────────────────────────────────────────── */}
      {(detail || detailLoading) && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Concept details">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-ink/40" onClick={closeSheet} />
          {/* Sheet */}
          <div className="relative w-full max-w-lg bg-card rounded-t-card border-2 border-b-0 border-ink max-h-[90vh] overflow-y-auto overscroll-contain animate-slide-up">
            {detailLoading && !detail ? (
              <div className="p-5">
                <LoadingState rows={3} label="Getting the concept ready" />
              </div>
            ) : detail ? (
              <ConceptDetailSheet detail={detail} onClose={() => setDetail(null)} onNavigate={openDetail} />
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Concept Detail Sheet ──────────────────────────────────────────────────────

function ConceptDetailSheet({
  detail,
  onClose,
  onNavigate,
}: {
  detail: ConceptDetail;
  onClose: () => void;
  onNavigate: (id: string) => void;
}) {
  const { concept, prerequisites, dependents, links, progress, flashcardProgress } = detail;
  // The one source of mastery words and colours.
  const band = progress ? masteryBand(progress.accuracy, progress.attempted > 0) : null;
  const bank = progress ? progress.difficultyBreakdown : null;

  return (
    <div className="p-5 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] space-y-4">
      {/* Handle bar */}
      <div className="flex justify-center -mt-1 mb-2" aria-hidden="true">
        <div className="w-10 h-1 rounded-full bg-line" />
      </div>

      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="w-14 h-14 rounded-tile border-2 border-line bg-soft flex items-center justify-center text-3xl shrink-0" aria-hidden="true">
          {concept.icon}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-display text-heading text-ink">{concept.name}</h2>
          <p className="text-label text-ink-muted mt-0.5">{concept.domainIsland}</p>
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            <span className="ui-chip">{diffLabel(concept.difficulty)}</span>
            <span className="text-caption text-ink-muted">
              Grades {concept.gradeRange[0]}–{concept.gradeRange[concept.gradeRange.length - 1]}
            </span>
            {concept.questionCount > 0 && (
              <span className="text-caption text-ink-muted">
                {concept.questionCount} questions
              </span>
            )}
          </div>
        </div>
        <IconButton label="Close concept details" onClick={onClose}>✕</IconButton>
      </div>

      {/* Description */}
      {concept.description && (
        <div className="bg-soft rounded-control p-3 border-2 border-line">
          <p className="text-body text-ink">{concept.description}</p>
        </div>
      )}

      {/* ── What to do ─────────────────────────────────────────────────────── */}
      {links && (links.practice || links.flashcard || links.example) && (
        <ul className="space-y-2">
          {links.practice && (
            <li>
              <ListRow
                href={links.practice.url}
                emoji="🎯"
                tileClass="bg-star"
                title="Practice questions"
                sub={
                  progress && progress.attempted > 0
                    ? `${progress.correct}/${progress.attempted} correct (${progress.accuracy}%)`
                    : undefined
                }
                pop
              />
            </li>
          )}
          {links.flashcard && (
            <li>
              <ListRow
                href={links.flashcard.url}
                emoji="🃏"
                title="Study flashcards"
                sub={
                  flashcardProgress && flashcardProgress.cardsSeen > 0
                    ? `${flashcardProgress.cardsSeen}/${flashcardProgress.totalCards} cards reviewed`
                    : undefined
                }
              />
            </li>
          )}
          {links.example && (
            <li>
              <ListRow href={links.example.url} emoji="💡" title="Watch examples" />
            </li>
          )}
        </ul>
      )}

      {/* ── Your Progress ──────────────────────────────────────────────────── */}
      {progress && band && progress.mastery !== 'NotStarted' && (
        <div>
          <h3 className="text-caption text-ink-muted mb-2">Your progress</h3>
          <div className="bg-soft rounded-control p-3 border-2 border-line flex items-center gap-4">
            <ProgressRing accuracy={progress.accuracy} band={band} />
            <div>
              <p className={`text-body font-extrabold ${band.text}`}>{band.label}</p>
              <p className="text-label text-ink-muted mt-0.5">
                {progress.correct} of {progress.attempted} questions correct
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Difficulty Breakdown ───────────────────────────────────────────── */}
      {bank && (bank.easy + bank.medium + bank.hard) > 0 && (
        <div>
          <h3 className="text-caption text-ink-muted mb-2">Question bank</h3>
          <div className="grid grid-cols-3 gap-2">
            {([['Easy', bank.easy], ['Medium', bank.medium], ['Hard', bank.hard]] as Array<[string, number]>).map(([name, n]) => (
              <div key={name} className="bg-soft rounded-control p-2.5 border-2 border-line text-center">
                <p className="font-display text-title text-ink">{n}</p>
                <p className="text-caption text-ink-muted">{name}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Prerequisites */}
      {prerequisites.length > 0 && (
        <div>
          <h3 className="text-caption text-ink-muted mb-2">Prerequisites ({prerequisites.length})</h3>
          <ul className="space-y-2">
            {prerequisites.map((p) => (
              <li key={p.id}>
                <ListRow
                  onClick={() => onNavigate(p.id)}
                  emoji={p.type === 'must_know' ? '🔒' : '🟡'}
                  title={p.name}
                  sub={p.type === 'must_know' ? 'Must know first' : 'Helpful to know'}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Leads to (dependents) */}
      {dependents.length > 0 && (
        <div>
          <h3 className="text-caption text-ink-muted mb-2">Unlocks ({dependents.length})</h3>
          <ul className="space-y-2">
            {dependents.map((d) => (
              <li key={d.id}>
                <ListRow
                  onClick={() => onNavigate(d.id)}
                  emoji={d.type === 'must_know' ? '🟢' : '🟡'}
                  title={d.name}
                  sub={d.type === 'must_know' ? 'Requires this concept' : 'Benefits from this'}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ── Smart Sparky Says ──────────────────────────────────────────────── */}
      <Note label="Sparky says" sparky="happy">
        {getSparkyMessage(progress, flashcardProgress, prerequisites, dependents)}
      </Note>
    </div>
  );
}

// ── Smart Sparky Message ──────────────────────────────────────────────────────

function getSparkyMessage(
  progress: ConceptProgress | null | undefined,
  flashcardProgress: ConceptFlashcardProgress | null | undefined,
  prerequisites: { id: string; name: string; type: string }[],
  dependents: { id: string; name: string; type: string }[],
): string {
  // Mastered
  if (progress?.mastery === 'Mastered') {
    if (dependents.length > 0) {
      return `You've mastered this! Time to unlock ${dependents.length === 1 ? 'the next concept' : `the ${dependents.length} concepts`} that come next!`;
    }
    return "You've mastered this concept! Amazing work!";
  }

  // Practicing with high accuracy
  if (progress?.mastery === 'Practicing' && progress.accuracy >= 70) {
    return 'Great progress! Keep going for mastery!';
  }

  // Practicing with low accuracy
  if (progress?.mastery === 'Practicing' && progress.accuracy < 70) {
    return 'Try the worked examples first, then practise again!';
  }

  // Has flashcard progress but no practice
  if (flashcardProgress && flashcardProgress.cardsSeen > 0 && (!progress || progress.attempted === 0)) {
    return 'You know the cards — now test yourself with practice questions!';
  }

  // Has prerequisites, no progress
  if (prerequisites.length > 0 && (!progress || progress.attempted === 0)) {
    return `Master the ${prerequisites.length} prerequisite${prerequisites.length > 1 ? 's' : ''} first, then this will be a breeze!`;
  }

  // Starting concept (no prerequisites)
  if (prerequisites.length === 0) {
    return 'No prerequisites needed — jump right in!';
  }

  return 'Tap Practice questions to get started!';
}
