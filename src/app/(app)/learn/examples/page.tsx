'use client';

import { useEffect, useRef, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import ListRow from '@/components/ui/ListRow';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { SparkyIntro, FilterChip, FilterRow } from '@/components/lesson/learnParts';
import { logError } from '@/lib/logger';
import { useStudentGrade } from '@/components/lesson/useStudentGrade';

// ── Types ─────────────────────────────────────────────────────────────────────

interface ExampleListItem {
  id: string;
  grade: number;
  topic: string;
  subTopic: string;
  difficulty: string;
  questionText: string;
  correctAnswer: string;
  correctAnswerText: string;
}

interface TopicSummary {
  topic: string;
  count: number;
}

// ── Topic emojis ──────────────────────────────────────────────────────────────

const TOPIC_EMOJI: Record<string, string> = {
  algebra: '🔤',
  geometry: '📐',
  fractions: '🍕',
  percentage: '💯',
  speed: '🏎️',
  ratio: '⚖️',
  hcf_lcm: '🔢',
  mensuration: '📏',
  bodmas: '🧮',
  patterns: '🔄',
  average: '📊',
  place_value: '🏗️',
  squares: '⬛',
  money: '💰',
  age: '🎂',
  counting: '🔢',
  measurement: '📐',
  integers: '➖',
  time_calendar: '🕐',
  roman: '🏛️',
  sets: '🔵',
  data: '📈',
};

function topicEmoji(topic: string): string {
  const lower = topic.toLowerCase().replace(/[^a-z_]/g, '');
  return TOPIC_EMOJI[lower] ?? '📘';
}

function topicLabel(topic: string): string {
  const words = topic.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function WorkedExamplesPage() {
  const [examples, setExamples] = useState<ExampleListItem[]>([]);
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);
  // False until the starting filters have been chosen (see below).
  const [ready, setReady] = useState(false);
  // The child's grade from the app shell (null for a moment when it is not known yet).
  const studentGrade = useStudentGrade();
  // True once the first list has been shown (or the empty-grade fallback used).
  const fellBackRef = useRef(false);

  // The list opens on the child's own grade. A link from a topic page
  // (/learn/examples?topic=bodmas&grade=5) opens on that topic and grade.
  // Chosen once; after that the chips are in charge.
  useEffect(() => {
    if (ready || studentGrade === null) return;
    const params = new URLSearchParams(window.location.search);
    const topicParam = params.get('topic');
    const gradeParam = Number(params.get('grade'));
    if (topicParam && /^[a-z_]{1,40}$/.test(topicParam)) setSelectedTopic(topicParam);
    setSelectedGrade(gradeParam >= 2 && gradeParam <= 9 ? Math.floor(gradeParam) : studentGrade);
    setReady(true);
  }, [ready, studentGrade]);

  useEffect(() => {
    if (!ready) return;
    let live = true;
    let refetching = false;
    const params = new URLSearchParams();
    if (selectedTopic) params.set('topic', selectedTopic);
    if (selectedGrade) params.set('grade', String(selectedGrade));
    const qs = params.toString();

    fetch(`/api/worked-examples${qs ? `?${qs}` : ''}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => {
        if (!live) return;
        // A grade with no examples of its own opens on every grade instead of an empty page.
        if (!fellBackRef.current && selectedGrade !== null && !selectedTopic && (data.examples ?? []).length === 0) {
          fellBackRef.current = true;
          refetching = true;
          setSelectedGrade(null);
          return;
        }
        fellBackRef.current = true;
        setExamples(data.examples ?? []);
        // The topic chips are the topics that have examples for the chosen grade.
        setTopics(data.topics ?? []);
      })
      .catch((err) => logError('[fetch]', err))
      .finally(() => { if (live && !refetching) setLoading(false); });
    return () => { live = false; };
  }, [ready, selectedTopic, selectedGrade]);

  // Available grades
  const grades = [2, 3, 4, 5, 6, 7, 8, 9];

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title="Sparky explains"
        subtitle={<>{loading ? 'Worked examples' : `${examples.length} worked examples`} with step-by-step solutions</>}
        backHref="/learn"
        backLabel="Back"
      />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        <SparkyIntro
          title="Watch me solve it step by step!"
          line="Tap any example to see how I think through the problem. Includes trap warnings!"
        />

        <div className="space-y-3">
          {/* Grade filter */}
          <FilterRow label="Grade" scroll>
            <FilterChip selected={selectedGrade === null} onClick={() => { setSelectedGrade(null); setLoading(true); }}>
              All grades
            </FilterChip>
            {grades.map((g) => (
              <FilterChip key={g} selected={selectedGrade === g} onClick={() => { setSelectedGrade(g); setLoading(true); }}>
                G{g}
              </FilterChip>
            ))}
          </FilterRow>

          {/* Topic chips */}
          <FilterRow label="Topic">
            <FilterChip selected={selectedTopic === null} onClick={() => { setSelectedTopic(null); setLoading(true); }}>
              All topics
            </FilterChip>
            {topics.map((t) => (
              <FilterChip
                key={t.topic}
                selected={selectedTopic === t.topic}
                onClick={() => { setSelectedTopic(t.topic); setLoading(true); }}
                emoji={topicEmoji(t.topic)}
              >
                {topicLabel(t.topic)} ({t.count})
              </FilterChip>
            ))}
          </FilterRow>
        </div>

        {/* Loading */}
        {loading && <LoadingState rows={5} label="Getting the examples ready" />}

        {/* Examples list */}
        {!loading && examples.length > 0 && (
          <ul className="space-y-3">
            {examples.map((ex) => (
              <li key={ex.id}>
                <ListRow
                  href={`/learn/examples/${ex.id}`}
                  emoji={topicEmoji(ex.topic)}
                  title={<span className="line-clamp-2">{ex.questionText}</span>}
                  sub={`${ex.subTopic || topicLabel(ex.topic)} · Grade ${ex.grade} · ${ex.difficulty}`}
                />
              </li>
            ))}
          </ul>
        )}

        {/* Empty state */}
        {!loading && examples.length === 0 && (
          <EmptyState
            mood="thinking"
            title="No examples found for this filter."
            action={{
              label: 'Clear filters',
              onClick: () => { setSelectedTopic(null); setSelectedGrade(null); setLoading(true); },
            }}
          />
        )}
      </div>
    </div>
  );
}
