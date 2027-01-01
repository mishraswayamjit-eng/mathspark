'use client';

import { useEffect, useState, useCallback, useRef, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import Card from '@/components/ui/Card';
import ListRow from '@/components/ui/ListRow';
import IconButton from '@/components/ui/IconButton';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { masteryBand, type MasteryBand } from '@/lib/masteryBand';
import Note from '@/components/ui/Note';
import TopicSticker from '@/components/ui/TopicSticker';
import { topicFamilyClasses } from '@/data/topicColors';
import { CardGrid, ExpandCard, FilterChip, FilterRow, LearnSubPage, SparkyIntro, TryNext } from '@/components/lesson/learnParts';
import { domainLook } from '@/components/lesson/learnLooks';
import { logError } from '@/lib/logger';
import LoadFailed from '@/components/ui/LoadFailed';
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

// ── Island map ────────────────────────────────────────────────────────────────

/** Height of one row of islands on the map, in px (the drawn path uses the same number). */
const MAP_ROW = 128;
/** Where a sticker's centre sits in its row, in px from the row top. */
const MAP_STOP_Y = 36;

interface MapIsland {
  domain: string;
  name: string;
}

/**
 * The islands as stops along a pencil path that snakes left to right, then right
 * to left. A picture to jump from: the island cards below say the same in words,
 * so the map is hidden from screen readers and its buttons are not in the tab
 * order.
 */
function IslandMap({ islands, cols, onPick }: { islands: MapIsland[]; cols: number; onPick: (domain: string) => void }) {
  const rows = Math.ceil(islands.length / cols);
  const cell = (i: number) => {
    const row = Math.floor(i / cols);
    const step = i % cols;
    const col = row % 2 === 0 ? step : cols - 1 - step;
    return { row, col };
  };
  // The path through the sticker centres, in a viewBox that is 100 wide per column
  // and MAP_ROW tall per row (stretched across, so the stroke does not scale).
  let d = '';
  islands.forEach((_, i) => {
    const { row, col } = cell(i);
    const x = col * 100 + 50;
    const y = row * MAP_ROW + MAP_STOP_Y;
    if (i === 0) { d = `M${x} ${y}`; return; }
    const prev = cell(i - 1);
    if (prev.row === row) d += ` L${x} ${y}`;
    else {
      // Round the end of the row: out to the side and down.
      const side = prev.col === 0 ? -30 : 30;
      const px = prev.col * 100 + 50;
      const py = prev.row * MAP_ROW + MAP_STOP_Y;
      d += ` C${px + side} ${py}, ${x + side} ${y}, ${x} ${y}`;
    }
  });
  return (
    <div className="relative" aria-hidden="true" style={{ height: rows * MAP_ROW }}>
      <svg
        className="absolute inset-0 w-full h-full text-ink-muted"
        viewBox={`0 0 ${cols * 100} ${rows * MAP_ROW}`}
        preserveAspectRatio="none"
        fill="none"
        focusable="false"
      >
        <path
          d={d}
          stroke="currentColor"
          strokeWidth={2.5}
          strokeDasharray="2 7"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div
        className="relative grid h-full"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, ${MAP_ROW}px)` }}
      >
        {islands.map((island, i) => {
          const { row, col } = cell(i);
          const look = domainLook(island.domain);
          return (
            <button
              key={island.domain}
              type="button"
              tabIndex={-1}
              onClick={() => onPick(island.domain)}
              style={{ gridRow: row + 1, gridColumn: col + 1 }}
              className="group flex flex-col items-center gap-1.5 pt-2 px-1 text-center rounded-card"
            >
              <span className="transition-transform group-hover:-translate-y-0.5 motion-reduce:transition-none">
                <TopicSticker family={look.family} icon={look.icon} size="md" />
              </span>
              <span className="text-caption font-extrabold text-ink leading-tight break-words max-w-full bg-card px-1 rounded-[4px]">
                {island.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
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
  const [attempt, setAttempt] = useState(0);
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);
  const [expandedDomain, setExpandedDomain] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConceptDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  // The concept whose details did not come back: the sheet says so, with Try again.
  const [detailFailedId, setDetailFailedId] = useState<string | null>(null);
  // The child's grade from the app shell (null for a moment when it is not known yet).
  const studentGrade = useStudentGrade();
  // False until the starting grade has been chosen; the map is not fetched before then.
  const [ready, setReady] = useState(false);
  // The ?open= deep link opens its concept once, not again on every grade change.
  const openedDeepLinkRef = useRef<string | null>(null);

  // Lock body scroll when detail sheet is open
  useEffect(() => {
    if (detail || detailLoading || detailFailedId) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [detail, detailLoading, detailFailedId]);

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
      .then((r) => { if (!r.ok) throw new Error(`concept-map ${r.status}`); return r.json(); })
      .then((data) => {
        // A later grade choice has started its own fetch: this answer is stale.
        if (!live) return;
        setNodes(data.nodes ?? []);
        setEdges(data.edges ?? []);
        if (data.meta?.domains) setDomains(data.meta.domains);
      })
      .catch((err) => { if (!live) return; logError('[concept-map] fetch', err); setFetchError(true); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [ready, selectedGrade, attempt]);

  // Fetch concept detail
  const openDetail = useCallback((id: string) => {
    setDetailLoading(true);
    setDetailFailedId(null);
    fetch(`/api/concept-map?id=${encodeURIComponent(id)}`)
      .then((r) => { if (!r.ok) throw new Error(`concept-map detail ${r.status}`); return r.json(); })
      .then((data) => setDetail(data))
      .catch((err) => { logError('[concept-map] fetch detail', err); setDetail(null); setDetailFailedId(id); })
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

  const closeSheet = () => { setDetail(null); setDetailLoading(false); setDetailFailedId(null); };

  // Open an island from the map: its card below opens and comes into view.
  const pickIsland = (domain: string) => {
    setExpandedDomain(domain);
    window.requestAnimationFrame(() => {
      document.getElementById(`island-${domain}`)?.scrollIntoView({ block: 'start' });
    });
  };

  const islands: MapIsland[] = Array.from(grouped.keys()).map((domain) => ({
    domain,
    name: domains[domain]?.island ?? domain,
  }));

  return (
    <>
      <LearnSubPage
        title="Concept map"
        subtitle={<>{totalNodes} concepts &middot; {domainCount} domains &middot; {edges.length} connections</>}
        backHref="/learn"
        backLabel="Back"
        intro={
          <SparkyIntro
            title="Explore the maths universe!"
            line="Each island is a maths domain. Tap to explore concepts and see how they connect!"
          />
        }
        side={
          <TryNext
            items={[
              { href: '/learn/lessons', icon: 'book', title: 'Concept lessons', sub: 'Learn a topic step by step' },
              { href: '/learn/examples', icon: 'play', title: 'Sparky explains', sub: 'Worked examples' },
            ]}
          />
        }
      >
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

        {/* The map: islands along a drawn path (a picture; the cards below are the words) */}
        {!loading && islands.length > 0 && (
          <Card pop tape pad="lg">
            <p className="font-display text-title text-ink mb-2" aria-hidden="true">Pick an island</p>
            <div className="tab:hidden"><IslandMap islands={islands} cols={3} onPick={pickIsland} /></div>
            <div className="hidden tab:block lap:hidden"><IslandMap islands={islands} cols={4} onPick={pickIsland} /></div>
            <div className="hidden lap:block"><IslandMap islands={islands} cols={5} onPick={pickIsland} /></div>
          </Card>
        )}

        {/* Domain islands */}
        {!loading && grouped.size > 0 && (
          <CardGrid>
            {Array.from(grouped.entries()).map(([domain, domainNodes]) => {
              const meta = domains[domain];
              const look = domainLook(domain);
              const isExpanded = expandedDomain === domain;
              const connectionCount = domainNodes.reduce((sum, n) => sum + (edgeCounts.get(n.id) ?? 0), 0);

              return (
                <ExpandCard
                  key={domain}
                  id={`island-${domain}`}
                  className="scroll-mt-24"
                  open={isExpanded}
                  onToggle={() => setExpandedDomain(isExpanded ? null : domain)}
                  lead={<TopicSticker family={look.family} icon={look.icon} size="sm" />}
                  title={meta?.island ?? domain}
                  sub={meta?.description}
                  foot={
                    <>
                      <span className="ui-chip">
                        {isExpanded ? 'Hide concepts' : `Show ${domainNodes.length} concepts`}
                      </span>
                      <span className="text-caption text-ink-muted">
                        {connectionCount} links
                      </span>
                    </>
                  }
                >
                  {meta?.description ? <p className="text-label text-ink-muted">{meta.description}</p> : null}
                  {/* Expanded: the island's concepts, easiest first, as stops on a route */}
                  <ol className={`relative space-y-2 ${topicFamilyClasses(look.family).scope}`}>
                    <span aria-hidden="true" className="absolute left-[15px] top-6 bottom-6 border-l-2 border-dotted border-ink-muted" />
                    {domainNodes
                      .sort((a, b) => a.difficulty - b.difficulty || a.gradeRange[0] - b.gradeRange[0])
                      .map((node, i) => (
                        <li key={node.id} className="relative flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="relative z-[1] w-8 h-8 shrink-0 rounded-full border-2 border-[color:var(--color-sticker-edge)] bg-card grid place-items-center text-caption font-extrabold text-ink"
                          >
                            {i + 1}
                          </span>
                          <div className="flex-1 min-w-0">
                            <ListRow
                              onClick={() => openDetail(node.id)}
                              family={look.family}
                              icon={look.icon}
                              title={node.name}
                              sub={`${diffLabel(node.difficulty)} · Grade ${node.gradeRange[0]}-${node.gradeRange[node.gradeRange.length - 1]}${
                                node.questionCount > 0 ? ` · ${node.questionCount} Qs` : ''
                              }`}
                            />
                          </div>
                        </li>
                      ))}
                  </ol>
                </ExpandCard>
              );
            })}
          </CardGrid>
        )}

        {/* Could not load */}
        {!loading && fetchError && <LoadFailed onRetry={() => setAttempt((n) => n + 1)} />}

        {/* Empty state */}
        {!loading && !fetchError && nodes.length === 0 && (
          <EmptyState
            mood="thinking"
            title="No concepts found for this grade."
            action={{ label: 'Show all grades', onClick: () => setSelectedGrade(null) }}
          />
        )}
      </LearnSubPage>

      {/* ── Concept Detail Sheet: from the bottom on phone, from the right on tablet and laptop ── */}
      {(detail || detailLoading || detailFailedId) && (
        <ConceptSheetFrame onClose={closeSheet}>
          {detailLoading && !detail ? (
            <div className="p-5">
              <LoadingState rows={3} label="Getting the concept ready" />
            </div>
          ) : detailFailedId && !detail ? (
            <div className="p-5">
              <LoadFailed onRetry={() => openDetail(detailFailedId)} />
            </div>
          ) : detail ? (
            <ConceptDetailSheet detail={detail} onClose={() => setDetail(null)} onNavigate={openDetail} />
          ) : null}
        </ConceptSheetFrame>
      )}
    </>
  );
}

/** The sheet's frame: a modal dialog (focus inside, Escape closes, focus back to the concept tapped). */
function ConceptSheetFrame({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onClose);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex items-end justify-center tab:items-stretch tab:justify-end focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="Concept details"
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden="true" />
      {/* Sheet */}
      <div className="relative w-full max-w-[560px] tab:w-[460px] tab:max-w-[calc(100vw-2rem)] bg-card rounded-t-card tab:rounded-t-none tab:rounded-l-card border-outline border-b-0 tab:border-b-outline tab:border-r-0 border-line-strong max-h-[90vh] tab:max-h-none tab:h-full overflow-y-auto overscroll-contain animate-slide-up tab:animate-slide-left">
        {children}
      </div>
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
  const band = progress ? masteryBand(progress.accuracy, progress.attempted) : null;
  const bank = progress ? progress.difficultyBreakdown : null;
  const look = domainLook(concept.domain);

  return (
    <div className="p-5 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] space-y-4">
      {/* Handle bar */}
      <div className="flex justify-center -mt-1 mb-2 tab:hidden" aria-hidden="true">
        <div className="w-10 h-1 rounded-full bg-line" />
      </div>

      {/* Header */}
      <div className="flex items-start gap-3">
        <TopicSticker family={look.family} icon={look.icon} size="md" />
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
        <IconButton label="Close concept details" icon="close" onClick={onClose} />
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
                icon="target"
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
                icon="cards"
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
              <ListRow href={links.example.url} icon="lightbulb" title="Watch examples" />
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
                  icon={p.type === 'must_know' ? 'flag' : 'lightbulb'}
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
                  icon={d.type === 'must_know' ? 'unlock' : 'sparkle'}
                  title={d.name}
                  sub={d.type === 'must_know' ? 'Requires this concept' : 'Benefits from this'}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ── Smart Sparky Says ──────────────────────────────────────────────── */}
      <Note title="Sparky says" sparky="happy" sparkySize={48} under="var(--color-card)">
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
