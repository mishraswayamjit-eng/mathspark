'use client';

import { useEffect, useState } from 'react';
import Sparky from '@/components/Sparky';
import { logError } from '@/lib/logger';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import ListRow from '@/components/ui/ListRow';
import LoadingState from '@/components/ui/LoadingState';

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
    <div className="bg-soft rounded-tile p-2.5 text-center border-2 border-line">
      <p className="font-display text-heading text-ink">{value}</p>
      <p className="text-caption text-ink-muted">{label}</p>
    </div>
  );
}

/** One row of the "how often does this topic come up" chart. */
function FrequencyRow({ name, percentage, count, quiet = false }: { name: string; percentage: number; count: number; quiet?: boolean }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-2">
        <span className={`text-label truncate ${quiet ? 'text-ink-muted' : 'text-ink'}`}>{name}</span>
        <span className="text-caption text-ink-muted shrink-0">
          {percentage}% · {count}
          <span className="sr-only"> questions</span>
        </span>
      </div>
      <div className="ui-meter h-3 mt-1" aria-hidden="true">
        <div
          className={`h-full transition-[width] duration-700 ${quiet ? 'bg-line' : 'bg-action'}`}
          style={{ width: `${Math.max(percentage, 3)}%` }}
        />
      </div>
    </li>
  );
}

/** A group of topic chips under a small heading. */
function TopicChips({ emoji, heading, topics }: { emoji: string; heading: string; topics: string[] }) {
  return (
    <div>
      <p className="text-label font-extrabold text-ink mb-2">
        <span aria-hidden="true">{emoji} </span>{heading}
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

  // Load overview
  useEffect(() => {
    fetch('/api/ipm-predictor')
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => {
        setGradeSummaries(data.grades ?? []);
        setInsights(data.insights ?? null);
      })
      .catch((err) => logError('[fetch]', err))
      .finally(() => setLoading(false));
  }, []);

  // Load grade detail
  useEffect(() => {
    if (!selectedGrade) { setPrediction(null); return; }
    setDetailLoading(true);
    fetch(`/api/ipm-predictor?grade=${selectedGrade}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => setPrediction(data.prediction ?? null))
      .catch((err) => logError('[fetch]', err))
      .finally(() => setDetailLoading(false));
  }, [selectedGrade]);

  const grades = [2, 3, 4, 5, 6, 7, 8, 9];

  const other = prediction ? prediction.topicFrequency.find((t) => t.topic === 'Other') : undefined;

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title="IPM exam predictor"
        subtitle="1,980 questions analysed · 10+ years of data"
        backHref="/practice/exam-tips"
        backLabel="Back to exam tips"
      />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        {/* Intro */}
        <Card className="flex items-start gap-3">
          <Sparky mood="happy" size={40} />
          <div>
            <p className="text-label font-extrabold text-ink">Know what&apos;s coming before the exam!</p>
            <p className="text-caption text-ink-muted mt-0.5">
              We analysed 10+ years of IPM Mega Finals to predict which topics appear most. Focus smart!
            </p>
          </div>
        </Card>

        {/* Grade selector */}
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Pick a grade">
          {grades.map((g) => {
            const summary = gradeSummaries.find((gs) => gs.grade === g);
            const isActive = selectedGrade === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGrade(isActive ? null : g)}
                aria-pressed={isActive}
                className={`min-h-[56px] flex flex-col items-center justify-center px-1 py-1.5 rounded-control border-2 transition-colors ${
                  isActive
                    ? 'bg-action text-card border-ink'
                    : 'bg-card text-ink border-line hover:border-ink'
                }`}
              >
                <span className="text-label font-extrabold">Grade {g}</span>
                {summary && (
                  <span className={`text-caption ${isActive ? 'text-card' : 'text-ink-muted'}`}>
                    {summary.totalQuestionsAnalyzed} Qs
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Loading */}
        {(loading || detailLoading) && <LoadingState rows={3} shape="card" label="Getting the predictions ready" />}

        {/* ── Grade Prediction Detail ────────────────────────────────── */}
        {!detailLoading && prediction && (
          <div className="space-y-4 animate-fade-in">
            {/* Overview card */}
            <Card as="section">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-title text-ink">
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
                <h3 className="text-title text-ink mb-3">
                  <span aria-hidden="true">🎯 </span>Focus on these topics
                </h3>
                <ol className="space-y-2 list-none m-0 p-0">
                  {prediction.predictedFocusAreas.filter((t) => t !== 'Other').map((topic, i) => (
                    <li key={topic} className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full flex items-center justify-center text-caption bg-soft text-ink border-2 border-line shrink-0" aria-hidden="true">
                        {i + 1}
                      </span>
                      <span className="text-body font-bold text-ink">{topic}</span>
                    </li>
                  ))}
                </ol>
              </Card>
            )}

            {/* Topic frequency chart */}
            <Card as="section">
              <h3 className="text-title text-ink mb-3">Topic frequency</h3>
              <ul className="space-y-3">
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
                <TopicChips emoji="🔴" heading="Always appears" topics={prediction.alwaysAppears.filter((t) => t !== 'Other')} />
                {prediction.frequentlyAppears.length > 0 && (
                  <TopicChips emoji="🟡" heading="Frequently appears" topics={prediction.frequentlyAppears} />
                )}
                {prediction.rarelyAppears.length > 0 && (
                  <TopicChips emoji="⚪" heading="Rarely appears" topics={prediction.rarelyAppears} />
                )}
              </Card>
            )}
          </div>
        )}

        {/* ── Overview (no grade selected) ───────────────────────────── */}
        {!loading && !selectedGrade && !detailLoading && (
          <div className="space-y-5">
            {/* Grade rows */}
            {gradeSummaries.length > 0 && (
              <ul className="space-y-3">
                {gradeSummaries.map((gs) => (
                  <li key={gs.grade}>
                    <ListRow
                      onClick={() => setSelectedGrade(gs.grade)}
                      emoji={`G${gs.grade}`}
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
            )}

            {/* Strategic insights */}
            {insights && (
              <Card as="section" className="space-y-3">
                <h3 className="text-title text-ink">
                  <span aria-hidden="true">💡 </span>Strategic insights
                </h3>

                {insights.topicsThatAlwaysAppear && (
                  <div className="bg-soft rounded-control p-3 border-2 border-line">
                    <p className="text-caption text-ink-muted mb-1">Key finding</p>
                    <p className="text-label text-ink">{insights.topicsThatAlwaysAppear}</p>
                  </div>
                )}

                {insights.difficultyTrend && (
                  <div className="bg-soft rounded-control p-3 border-2 border-line">
                    <p className="text-caption text-ink-muted mb-1">Difficulty trend</p>
                    <p className="text-label text-ink">{insights.difficultyTrend}</p>
                  </div>
                )}

                {insights.topStrategicAdvice && insights.topStrategicAdvice.length > 0 && (
                  <div>
                    <p className="text-caption text-ink-muted mb-2">Top tips</p>
                    <ul className="space-y-2">
                      {insights.topStrategicAdvice.map((tip, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="shrink-0" aria-hidden="true">💎</span>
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
              <Sparky mood="happy" size={40} />
              <div>
                <p className="text-label font-extrabold text-ink">Smart preparation = better scores!</p>
                <p className="text-caption text-ink-muted mt-0.5">
                  Tap any grade above to see exactly which topics appear most. Focus on what matters!
                </p>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
