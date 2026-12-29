import ListRow from '@/components/ui/ListRow';
import { topicClasses } from '@/data/topicColors';
import { practiceHrefWithChapter, type ChapterChoice } from '@/lib/chapters/offer';

// "Pick a chapter" on a topic page (design/next-level/pick-a-chapter.md): the whole
// topic first, then one row per chapter in teaching order (its name, one line, how
// many questions). Each row opens normal practice kept to that chapter
// (`chapter=<id>` on the practice link; the server checks it). The chapter is not
// remembered: it lives in the link only.
//
//   Every width: one list. The section sits in the topic page's left pane, which is
//     about 290px of row on a tablet held upright, about 505px on one held sideways
//     and about 570px on a laptop (measured at 820, 1180 and 1440 wide). Two rows side
//     by side would leave a chapter name about 150px or less, so the rows stay one to a
//     row rather than squeeze (each row is 76 to 176px tall, never under 56px).
//
// No hooks: the topic page and the dev story page (/dev/learn-story) both render it.
// The page renders nothing at all when the topic offers no chapters.

export interface ChapterPickerProps {
  /** The topic-tree node id: its family colour. */
  topicId: string;
  topicName: string;
  /** Where "practise" goes for this topic (its query string is kept). */
  practiceHref: string;
  chapters: ChapterChoice[];
}

function questionCount(n: number): string {
  return n === 1 ? '1 question' : `${n} questions`;
}

export default function ChapterPicker({ topicId, topicName, practiceHref, chapters }: ChapterPickerProps) {
  const tc = topicClasses(topicId);
  return (
    <section id="pick-a-chapter" aria-labelledby="pick-a-chapter-heading" data-testid="topic-chapters" className="scroll-mt-6">
      <h2 id="pick-a-chapter-heading" className="font-display text-heading text-ink">Pick a chapter</h2>
      <ul className="mt-3 space-y-3">
        <li data-testid="topic-chapter-all">
          <ListRow
            href={practiceHref}
            icon="practise"
            tileClass={tc.bgWash}
            title={`All of ${topicName}`}
            sub="Every chapter, mixed together"
          />
        </li>
        {chapters.map((c) => (
          <li key={c.id} data-testid="topic-chapter" data-chapter={c.id}>
            <ListRow
              href={practiceHrefWithChapter(practiceHref, c.id)}
              icon={<span className="font-display text-title text-ink">{c.order}</span>}
              tileClass={tc.bgWash}
              title={c.name}
              sub={
                <>
                  {c.blurb}
                  <span className="block text-caption font-bold text-ink-muted mt-0.5">{questionCount(c.count)}</span>
                </>
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
