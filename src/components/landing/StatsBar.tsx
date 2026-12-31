import { LESSON_SIZE } from '@/components/practice/constants';
import { QUIZ_LENGTH } from '@/app/(app)/start/flow';
import { PUBLIC_GRADE5_TOPICS, PUBLIC_QUESTION_FLOOR_TEXT } from '@/lib/seo/bankFacts';

function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="text-center py-5 px-2 overflow-hidden">
      <div className="font-display text-heading tab:text-display lap:text-stage text-ink tabular-nums leading-none truncate">
        {value}
      </div>
      <div className="text-ink-muted text-caption tab:text-label mt-1.5 leading-tight">{label}</div>
    </div>
  );
}

// Facts about the app only, each read from the code, so the page can never claim more
// than is there: the Grade 4 and 5 questions practice always serves (rounded down,
// src/lib/seo/bankFacts.ts), the Grade 5 topics in the topic tree, the questions in a
// practice session (LESSON_SIZE) and in the start quiz (QUIZ_LENGTH). No user numbers.
// The numbers are in the first HTML (search engines and slow phones see them at once);
// they no longer count up from zero.
export default function StatsBar() {
  return (
    <section className="py-8 px-4 tab:px-8">
      <div className="max-w-[960px] mx-auto">
        <div className="grid grid-cols-2 tab:grid-cols-4 bg-card border-2 border-line-strong rounded-card shadow-hard [&>*]:border-line [&>*:nth-child(odd)]:border-r-2 [&>*:nth-child(-n+2)]:border-b-2 tab:[&>*]:border-b-0 tab:[&>*]:border-r-2 tab:[&>*:last-child]:border-r-0">
          <StatCard value={`${PUBLIC_QUESTION_FLOOR_TEXT}+`} label="Questions for Grades 4–5" />
          <StatCard value={String(PUBLIC_GRADE5_TOPICS)} label="Grade 5 topics" />
          <StatCard value={String(LESSON_SIZE)} label="Questions in a session" />
          <StatCard value={String(QUIZ_LENGTH)} label="Questions to find a start" />
        </div>
      </div>
    </section>
  );
}
