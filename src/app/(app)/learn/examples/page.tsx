'use client';

import { useEffect, useRef, useState } from 'react';
import ListRow from '@/components/ui/ListRow';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { LearnSubPage, SparkyIntro, FilterChip, FilterRow, TryNext } from '@/components/lesson/learnParts';
import { subjectLook } from '@/components/lesson/learnLooks';
import { logError } from '@/lib/logger';
import { useStudentGrade } from '@/components/lesson/useStudentGrade';
import LoadFailed from '@/components/ui/LoadFailed';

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
  // A request that did not come back: a kind "try again", never "no examples".
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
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

    setLoading(true);
    setFailed(false);
    fetch(`/api/worked-examples${qs ? `?${qs}` : ''}`)
      .then((r) => { if (!r.ok) throw new Error(`worked-examples ${r.status}`); return r.json(); })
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
      .catch((err) => {
        logError('[examples] fetch', err);
        if (live) setFailed(true);
      })
      .finally(() => { if (live && !refetching) setLoading(false); });
    return () => { live = false; };
  }, [ready, selectedTopic, selectedGrade, attempt]);

  // Available grades
  const grades = [2, 3, 4, 5, 6, 7, 8, 9];

  return (
    <LearnSubPage
      title="Sparky explains"
      subtitle={<>{loading || failed ? 'Worked examples' : `${examples.length} worked examples`} with step-by-step solutions</>}
      backHref="/learn"
      backLabel="Back"
      intro={
        <SparkyIntro
          title="Watch me solve it step by step!"
          line="Tap any example to see how I think through the problem. Includes trap warnings!"
        />
      }
      side={
        <TryNext
          items={[
            { href: '/learn/lessons', icon: 'book', title: 'Concept lessons', sub: 'Five levels for each topic' },
            { href: '/learn/mistakes', icon: 'search', title: 'Mistake patterns', sub: 'Spot the common traps' },
          ]}
        />
      }
    >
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
              icon={subjectLook(t.topic).icon}
            >
              {topicLabel(t.topic)} ({t.count})
            </FilterChip>
          ))}
        </FilterRow>
      </div>

      {/* Loading */}
      {loading && <LoadingState rows={6} label="Getting the examples ready" />}

      {/* The request did not come back */}
      {!loading && failed && <LoadFailed onRetry={() => setAttempt((n) => n + 1)} />}

      {/* Examples list */}
      {!loading && !failed && examples.length > 0 && (
        <ul className="grid grid-cols-1 gap-3 tab:grid-cols-2 tab:gap-4">
          {examples.map((ex) => {
            const look = subjectLook(ex.topic);
            return (
              <li key={ex.id} className="min-w-0 flex">
                <ListRow
                  href={`/learn/examples/${ex.id}`}
                  family={look.family}
                  icon={look.icon}
                  title={<span className="line-clamp-2">{ex.questionText}</span>}
                  sub={`${ex.subTopic || topicLabel(ex.topic)} · Grade ${ex.grade} · ${ex.difficulty}`}
                />
              </li>
            );
          })}
        </ul>
      )}

      {/* Empty state */}
      {!loading && !failed && examples.length === 0 && (
        <EmptyState
          mood="thinking"
          title="No examples found for this filter."
          action={{
            label: 'Clear filters',
            onClick: () => { setSelectedTopic(null); setSelectedGrade(null); setLoading(true); },
          }}
        />
      )}
    </LearnSubPage>
  );
}
