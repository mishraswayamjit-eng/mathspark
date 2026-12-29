import LoadingState from '@/components/ui/LoadingState';
import { LearnSubPage, SparkyIntro, TryNext } from '@/components/lesson/learnParts';

// While the route loads: the Concept lessons page as page.tsx draws it while its
// progress arrives (the same LearnSubPage, Sparky's note and "Try next"), with
// placeholder rows where the topics will be. Keep the two in step.
export default function LessonsLoading() {
  return (
    <LearnSubPage
      title="Concept lessons"
      backHref="/learn"
      backLabel="Back"
      intro={
        <SparkyIntro
          title="Learn new concepts step by step!"
          line="Each topic has 5 levels with lessons and quizzes."
        />
      }
      side={
        <TryNext
          items={[
            { href: '/learn/hands-on', icon: 'fractions', title: 'Hands-on lessons', sub: 'Colour and build the answer' },
            { href: '/learn/concept-trainer', icon: 'lightbulb', title: 'Concept trainer', sub: 'Three thinking steps' },
            { href: '/learn/examples', icon: 'play', title: 'Sparky explains', sub: 'Worked examples' },
          ]}
        />
      }
    >
      <LoadingState rows={6} label="Getting your lessons ready" />
    </LearnSubPage>
  );
}
