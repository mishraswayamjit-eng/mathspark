import type { Metadata } from 'next';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import { livingMathsOn } from '@/lib/living/fromLesson';
import LivingHome from './LivingHome';

/**
 * Living Maths: lessons where the working moves while Sparky explains it, for
 * every board (src/lib/living/registry.ts), grouped by kind of maths. Each one
 * is the "Explain it to me" lesson of a real question (the same route and the
 * same truth checks as in practice). Grade 5 only, where the lessons exist.
 */

export const metadata: Metadata = { title: 'Living Maths' };

export default function LivingMathsPage() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Living Maths" subtitle="Lessons that move" backHref="/learn" backLabel="Back to Learn" />
      <div className="max-w-lg mx-auto px-4 pt-5">
        {livingMathsOn() ? (
          <LivingHome />
        ) : (
          // Switched off (LIVING_MATHS=off): say so kindly and point at the topics.
          <EmptyState
            title="Living Maths is having a rest"
            line="It will be back soon. Your topics are ready for you!"
            action={{ label: 'Go to my topics', href: '/learn' }}
          />
        )}
      </div>
    </div>
  );
}
