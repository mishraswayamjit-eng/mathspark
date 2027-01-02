'use client';

import { useEffect, useState } from 'react';
import Sparky from '@/components/Sparky';
import { logError } from '@/lib/logger';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import ListRow from '@/components/ui/ListRow';
import LoadingState from '@/components/ui/LoadingState';
import LoadFailed from '@/components/ui/LoadFailed';
import Note from '@/components/ui/Note';
import Panes from '@/components/ui/Panes';
import Icon, { type IconName } from '@/components/ui/Icon';
import { WidePage } from '@/components/ui/PageColumn';

// ── Types ─────────────────────────────────────────────────────────────────────

interface TopicFreq {
  topic: string;
  count: number;
  percentage: number;
}

interface GradePrediction {
  grade: number;
  totalQuestionsAnalyzed: number;
  yearsAnalyzed: number;
  yearRange: string;
  topicFrequency: TopicFreq[];
  alwaysAppears: string[];
  frequentlyAppears: string[];
  rarelyAppears: string[];
  predictedFocusAreas: string[];
  predictedPaper: string | null;
}

interface Insights {
  topicsThatAlwaysAppear: string;
  difficultyTrend: string;
  topStrategicAdvice: string[];
}

interface GradeSummary {
  grade: number;
  totalQuestionsAnalyzed: number;
  yearsAnalyzed: number;
  yearRange: string;
  topTopics: string[];
  focusAreaCount: number;
}

// ── Small parts ───────────────────────────────────────────────────────────────

/** One figure of the grade overview. */
function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="bg-paper rounded-tile px-2 py-3 text-center border-2 border-line">
      <p className="font-display text-heading text-ink tabular-nums">{value}</p>
      <p className="text-caption font-bold text-ink-muted">{label}</p>
    </div>
  );
}

/**
 * One row of the "how often does this topic come up" chart. The name and the
 * numbers are written out, so the bar is only a picture of them.
 */
function FrequencyRow({ name, percentage, count, quiet = false }: { name: string; percentage: number; count: number; quiet?: boolean }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-2">
        <span className={`text-label font-bold truncate ${quiet ? 'text-ink-muted' : 'text-ink'}`}>{name}</span>
        <span className="text-caption font-extrabold text-ink-muted shrink-0 tabular-nums">
          {percentage}% · {count}
          <span className="sr-only"> questions</span>
        </span>
      </div>
      <div className="h-4 mt-1 rounded-full border-2 border-line-strong bg-card overflow-hidden" aria-hidden="true">
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${quiet ? 'bg-line' : 'bg-action'}`}
          style={{ width: `${Math.max(percentage, 3)}%` }}
        />
      </div>
    </li>
  );
}

/** A group of topic chips under a small heading. */
function TopicChips({ icon, tone, heading, topics }: { icon: IconName; tone: 'action' | 'star' | 'none'; heading: string; topics: string[] }) {
  return (
    <div>
      <p className="text-label font-extrabold text-ink mb-2 inline-flex items-center gap-1.5">
        <Icon name={icon} size={20} tone={tone} />{heading}
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {topics.map((t) => (
          <li key={t} className="ui-chip">{t}</li>
        ))}
      </ul>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function IPMPredictorPage() {
  const [gradeSummaries, setGradeSummaries] = useState<GradeSummary[]>([]);
  const [insights, setInsights] = useState<Insights | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);
  const [prediction, setPrediction] = useState<GradePrediction | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  // A request that did not come back: a kind "try again" where its content would be.
  const [overviewFailed, setOverviewFailed] = useState(false);
  const [overviewAttempt, setOverviewAttempt] = useState(0);
  const [detailFailed, setDetailFailed] = useState(false);
  const [detailAttempt, setDetailAttempt] = useState(0);

  // Load overview
  useEffect(() => {
    let live = true;
    setLoading(true);
    setOverviewFailed(false);
    fetch('/api/ipm-predictor')
      .then((r) => { if (!r.ok) throw new Error(`ipm-predictor ${r.status}`); return r.json(); })
      .then((data) => {
        if (!live) return;
        setGradeSummaries(data.grades ?? []);
        setInsights(data.insights ?? null);
      })
      .catch((err) => {
        logError('[predictor] fetch', err);
        if (live) setOverviewFailed(true);
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [overviewAttempt]);

  // Load grade detail
  useEffect(() => {
    setDetailFailed(false);
    if (!selectedGrade) { setPrediction(null); return; }
    let live = true;
    setDetailLoading(true);
    fetch(`/api/ipm-predictor?grade=${selectedGrade}`)
      .then((r) => { if (!r.ok) throw new Error(`ipm-predictor grade ${r.status}`); return r.json(); })
      .then((data) => { if (live) setPrediction(data.prediction ?? null); })
      .catch((err) => {
        logError('[predictor] fetch grade', err);
        if (live) { setPrediction(null); setDetailFailed(true); }
      })
      .finally(() => { if (live) setDetailLoading(false); });
    return () => { live = false; };
  }, [selectedGrade, detailAttempt]);

  const grades = [2, 3, 4, 5, 6, 7, 8, 9];

  const other = prediction ? prediction.topicFrequency.find((t) => t.topic === 'Other') : undefined;

  return (
    <WidePage className="min-h-screen pb-24 tab:pb-12">
      <PageHeader
        title="IPM exam predictor"
        subtitle="1,980 questions analysed · 10+ years of data"
        backHref="/practice/exam-tips"
        backLabel="Back to exam tips"
      />

      <div className="px-4 pt-5 tab:px-0 tab:pt-2">
        <div className="max-w-[1240px] grid gap-6">
          {/* Intro */}
          <Note sparky="hello" sparkySize={56} title="Know what's coming before the exam!" className="tab:max-w-[760px]">
            We analysed 10+ years of IPM Mega Finals to predict which topics appear most. Focus smart!
          </Note>

          {/* Grade selector */}
          <div className="grid grid-cols-4 tab:grid-cols-8 gap-2 tab:max-w-[960px]" role="group" aria-label="Pick a grade">
            {grades.map((g) => {
              const summary = gradeSummaries.find((gs) => gs.grade === g);
              const isActive = selectedGrade === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setSelectedGrade(isActive ? null : g)}
                  aria-pressed={isActive}
                  className={`min-h-[56px] flex flex-col items-center justify-center px-1 py-1.5 rounded-control border-2 transition-[background-color,border-color,transform] duration-150 active:translate-y-[1px] ${
                    isActive
                      ? 'bg-action text-card border-[color:var(--fill-outline)] shadow-hard-xs'
                      : 'bg-card text-ink border-line hover:border-line-strong'
                  }`}
                >
                  <span className="text-label font-extrabold">Grade {g}</span>
                  {summary && (
                    <span className={`text-caption font-bold ${isActive ? 'text-card' : 'text-ink-muted'}`}>
                      {summary.totalQuestionsAnalyzed} Qs
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Loading */}
          {(loading || detailLoading) && (
            <div className="tab:max-w-[760px]">
              <LoadingState rows={3} shape="card" label="Getting the predictions ready" />
            </div>
          )}

          {/* A grade's prediction that did not come back */}
          {!detailLoading && selectedGrade && detailFailed && (
            <div className="tab:max-w-[760px]">
              <LoadFailed onRetry={() => setDetailAttempt((n) => n + 1)} />
            </div>
          )}

          {/* ── Grade Prediction Detail ────────────────────────────────── */}
          {!detailLoading && prediction && (
            <div className="animate-fade-in">
              <Panes
                main={
                  <div className="grid gap-5">
                    {/* Overview card */}
                    <Card as="section">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <h2 className="font-display text-title text-ink">
                          Grade {prediction.grade} analysis
                        </h2>
                        {prediction.yearRange !== '?-?' && (
                          <span className="ui-chip shrink-0">{prediction.yearRange}</span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <Stat value={prediction.totalQuestionsAnalyzed} label="Questions" />
                        <Stat value={prediction.yearsAnalyzed || '—'} label="Years" />
                        <Stat value={prediction.topicFrequency.filter((t) => t.topic !== 'Other').length} label="Topics" />
                      </div>
                    </Card>

                    {/* Predicted focus areas: the one emphasised card */}
                    {prediction.predictedFocusAreas.length > 0 && (
                      <Card as="section" pop>
                        <h3 className="font-display text-title text-ink mb-3 inline-flex items-center gap-2">
                          <Icon name="target" size={24} tone="action" />Focus on these topics
                        </h3>
                        <ol className="space-y-2 list-none m-0 p-0">
                          {prediction.predictedFocusAreas.filter((t) => t !== 'Other').map((topic, i) => (
                            <li key={topic} className="flex items-center gap-2.5">
                              <span className="w-8 h-8 rounded-note flex items-center justify-center text-label font-extrabold bg-hl text-ink border-2 border-line-strong shrink-0 tabular-nums" aria-hidden="true">
                                {i + 1}
                              </span>
                              <span className="text-body font-bold text-ink">{topic}</span>
                            </li>
                          ))}
                        </ol>
                      </Card>
                    )}
                  </div>
                }
                side={
                  <div className="grid gap-5">
                    {/* Topic frequency chart */}
                    <Card as="section">
                      <h3 className="font-display text-title text-ink mb-3">Topic frequency</h3>
                      <ul className="space-y-3" aria-label="How often each topic comes up">
                        {prediction.topicFrequency
                          .filter((t) => t.topic !== 'Other')
                          .map((t) => (
                            <FrequencyRow key={t.topic} name={t.topic} percentage={t.percentage} count={t.count} />
                          ))}
                        {/* "Other" is shown last and quieter */}
                        {other && <FrequencyRow name="Other / Mixed" percentage={other.percentage} count={other.count} quiet />}
                      </ul>
                    </Card>

                    {/* Always / Frequently / Rarely appears */}
                    {prediction.alwaysAppears.length > 0 && (
                      <Card as="section" className="space-y-4">
                        <TopicChips icon="target" tone="action" heading="Always appears" topics={prediction.alwaysAppears.filter((t) => t !== 'Other')} />
                        {prediction.frequentlyAppears.length > 0 && (
                          <TopicChips icon="star" tone="star" heading="Frequently appears" topics={prediction.frequentlyAppears} />
                        )}
                        {prediction.rarelyAppears.length > 0 && (
                          <TopicChips icon="clock" tone="none" heading="Rarely appears" topics={prediction.rarelyAppears} />
                        )}
                      </Card>
                    )}
                  </div>
                }
              />
            </div>
          )}

          {/* The overview that did not come back */}
          {!loading && !selectedGrade && overviewFailed && (
            <div className="tab:max-w-[760px]">
              <LoadFailed onRetry={() => setOverviewAttempt((n) => n + 1)} />
            </div>
          )}

          {/* ── Overview (no grade selected) ───────────────────────────── */}
          {!loading && !selectedGrade && !detailLoading && !overviewFailed && (
            <Panes
              lap="minmax(0,1fr) 420px"
              main={
                gradeSummaries.length > 0 ? (
                  <ul className="grid gap-3 lap:grid-cols-2 lap:gap-4">
                    {gradeSummaries.map((gs) => (
                      <li key={gs.grade} className="min-w-0 flex [&>*]:flex-1">
                        <ListRow
                          onClick={() => setSelectedGrade(gs.grade)}
                          icon={<span className="font-display text-title leading-none">G{gs.grade}</span>}
                          title={`Grade ${gs.grade} prediction`}
                          sub={
                            <>
                              <span className="block">
                                {gs.totalQuestionsAnalyzed} Qs analysed
                                {gs.yearsAnalyzed > 0 && ` · ${gs.yearsAnalyzed} years`}
                              </span>
                              {gs.topTopics.length > 0 && (
                                <span className="flex gap-1 mt-1 flex-wrap">
                                  {gs.topTopics.map((t) => (
                                    <span key={t} className="ui-chip">{t}</span>
                                  ))}
                                </span>
                              )}
                            </>
                          }
                        />
                      </li>
                    ))}
                  </ul>
                ) : null
              }
              side={
                <div className="grid gap-5">
                  {/* Strategic insights */}
                  {insights && (
                    <Card as="section" className="space-y-3">
                      <h3 className="font-display text-title text-ink inline-flex items-center gap-2">
                        <Icon name="lightbulb" size={24} tone="hint" />Strategic insights
                      </h3>

                      {insights.topicsThatAlwaysAppear && (
                        <div className="bg-paper rounded-control p-3 border-2 border-line">
                          <p className="text-caption font-extrabold text-ink-muted mb-1">Key finding</p>
                          <p className="text-label text-ink">{insights.topicsThatAlwaysAppear}</p>
                        </div>
                      )}

                      {insights.difficultyTrend && (
                        <div className="bg-paper rounded-control p-3 border-2 border-line">
                          <p className="text-caption font-extrabold text-ink-muted mb-1">Difficulty trend</p>
                          <p className="text-label text-ink">{insights.difficultyTrend}</p>
                        </div>
                      )}

                      {insights.topStrategicAdvice && insights.topStrategicAdvice.length > 0 && (
                        <div>
                          <p className="text-caption font-extrabold text-ink-muted mb-2">Top tips</p>
                          <ul className="space-y-2">
                            {insights.topStrategicAdvice.map((tip, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="shrink-0 mt-0.5"><Icon name="star" size={18} tone="star" /></span>
                                <p className="text-label text-ink">{tip}</p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </Card>
                  )}

                  {/* Sparky encouragement */}
                  <Card className="flex items-start gap-3">
                    <Sparky mood="happy" size={48} />
                    <div>
                      <p className="text-label font-extrabold text-ink">Smart preparation = better scores!</p>
                      <p className="text-caption font-bold text-ink-muted mt-0.5">
                        Tap any grade above to see exactly which topics appear most. Focus on what matters!
                      </p>
                    </div>
                  </Card>
                </div>
              }
            />
          )}
        </div>
      </div>
    </WidePage>
  );
}
