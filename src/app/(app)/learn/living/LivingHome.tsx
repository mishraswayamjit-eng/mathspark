'use client';

import { useEffect, useState } from 'react';
import KatexRenderer from '@/components/KatexRenderer';
import ListRow from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import Note from '@/components/ui/Note';
import Icon from '@/components/ui/Icon';
import { useStudent } from '@/components/shell/StudentProvider';
import { topicFamilyClasses } from '@/data/topicColors';
import { labelAsLatex, livingLessonHref } from '@/lib/living/showcase';
import { animatedLine, withCommas, type LivingHubData, type LivingHubTopic } from '@/lib/livingHub';
import { gradesLabel, livingOpenTo } from '@/lib/living/grades';
import { readWatched } from './watched';

/**
 * The Living Maths home: what it is in one line, then every topic of the child's grade
 * that has animated explanations, grouped by topic family (the Learn tab's order). Each topic
 * row says how many of its questions have one and opens a real lesson for it ("Watch
 * one": the first lesson not yet watched on this device). The ticks are kept on this
 * device only. Nothing here is scored or saved.
 *
 * Phone: the note, then the families in one column. From `tab`: the topics two to a
 * row under each family heading.
 *
 * The data comes from the server (src/lib/livingHub.ts over the availability map): one
 * list per grade Living Maths is open to (LIVING_GRADES, default Grade 5). This screen
 * picks the child's grade's list and knows only that and the device's ticks.
 */

/** A row's maths, drawn the way the rest of the app draws maths (KaTeX). */
export function MathsLabel({ label }: { label: string }) {
  return (
    <span className="inline-block min-h-[1.5em]">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true"><KatexRenderer latex={labelAsLatex(label)} /></span>
    </span>
  );
}

export interface LivingHomeProps {
  /** One list per open grade, smallest grade first (never empty). */
  hubs: LivingHubData[];
}

/** The list to show: the child's grade's; before the child is known, Grade 5's (else the first). */
export function hubForGrade(hubs: LivingHubData[], grade: number | null): LivingHubData | null {
  if (grade !== null) return hubs.find((h) => h.grade === grade) ?? null;
  return hubs.find((h) => h.grade === 5) ?? hubs[0] ?? null;
}

function TopicRow({ topic, watched }: { topic: LivingHubTopic; watched: string[] }) {
  const unseen = topic.lessons.filter((l) => watched.indexOf(l.questionId) === -1);
  const lesson = unseen.length > 0 ? unseen[0] : topic.lessons.length > 0 ? topic.lessons[0] : null;
  const allSeen = topic.lessons.length > 0 && unseen.length === 0;
  const sub = (
    <>
      <span className="block">{lesson ? `Watch one: ${lesson.title}` : 'Practise, then tap Explain it to me'}</span>
      <span className="block text-caption font-bold text-ink-muted mt-0.5" data-testid="living-topic-count">
        {animatedLine(topic.served)}
      </span>
    </>
  );
  return (
    <ListRow
      href={lesson ? livingLessonHref(lesson.questionId) : topic.practiceHref}
      topic={topic.nodeId}
      title={topic.name}
      sub={sub}
      status={allSeen ? { label: 'Watched', tone: 'success' } : undefined}
    />
  );
}

export default function LivingHome({ hubs }: LivingHomeProps) {
  const { student } = useStudent();
  const [watched, setWatched] = useState<string[]>([]);
  const studentId = student ? student.id : null;

  // Read on arrival (and when the child is known): coming back from a lesson
  // mounts this screen again, so a new tick shows straight away.
  useEffect(() => {
    setWatched(readWatched(studentId));
  }, [studentId]);

  // Only the open grades have lessons; other grades get theirs later.
  const grades = hubs.map((h) => h.grade);
  const data = hubForGrade(hubs, student ? student.grade : null);
  if (!data || (student && !livingOpenTo(student.grade, grades))) {
    return (
      <EmptyState
        title={`Living Maths is for ${gradesLabel(grades)} just now`}
        line="Lessons for your grade are on the way. Your topics are ready for you!"
        action={{ label: 'Go to my topics', href: '/learn' }}
      />
    );
  }

  return (
    <div className="space-y-8">
      <Note sparky="hello" title="Watch the maths move" className="lap:max-w-[860px]">
        <p>Sparky works out a real question on the board, one step at a time, and you watch the numbers move. Pick a topic to watch one.</p>
        <p className="mt-2 flex items-start gap-2 font-semibold">
          <Icon name="sound-on" size={22} className="shrink-0 mt-0.5" />
          <span>Turn your sound on: Sparky talks you through it.</span>
        </p>
      </Note>

      <p className="text-label font-bold text-ink-muted -mt-2" data-testid="living-total">
        {withCommas(data.served)}{` Grade ${data.grade} questions have an animated explanation. When you practise, tap`}{' '}
        <span className="text-ink">Explain it to me</span> to watch one.
      </p>

      {data.families.map((f) => (
        <section
          key={f.family}
          aria-labelledby={`living-family-${f.family}`}
          className={topicFamilyClasses(f.family).scope}
          data-testid={`living-family-${f.family}`}
        >
          <div id={`living-family-${f.family}`}>
            <SectionTitle
              icon={<span className={`w-3 h-3 rounded-full border-outline border-line-strong ${topicFamilyClasses(f.family).bg}`} aria-hidden="true" />}
            >
              {f.title}
            </SectionTitle>
          </div>
          <ul className="grid grid-cols-1 gap-3 mt-3 tab:grid-cols-2 tab:gap-4">
            {f.topics.map((t) => (
              <li key={t.nodeId} className="min-w-0 flex" data-testid="living-topic" data-node={t.nodeId}>
                <TopicRow topic={t} watched={watched} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
