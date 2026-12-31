import type { Metadata } from 'next';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import { WidePage } from '@/components/ui/PageColumn';
import { livingAvailability } from '@/lib/livingAvailability';
import { livingHubData } from '@/lib/livingHub';
import LivingHome from './LivingHome';

/**
 * Living Maths: lessons where the working moves while Sparky explains it. Every Grade 5
 * topic with animated explanations, grouped by topic family, with how many of its
 * questions have one (src/lib/livingAvailability.ts, counted by the boards that serve
 * them) and a real lesson to watch. Each lesson is the "Explain it to me" lesson of a
 * real question (the same route and the same truth checks as in practice).
 * Grade 5 only, where the lessons exist. With LIVING_MATHS=off nothing is listed.
 */

export const metadata: Metadata = { title: 'Living Maths' };

export default function LivingMathsPage() {
  const data = livingHubData(livingAvailability());
  return (
    <WidePage className="max-w-[1240px] pb-24 tab:pb-12">
      <PageHeader title="Living Maths" subtitle="Watch the maths move" backHref="/learn" backLabel="Back to Learn" />
      <div className="px-4 pt-5 tab:px-0 tab:pt-2">
        {data ? (
          <LivingHome data={data} />
        ) : (
          // Switched off (LIVING_MATHS=off): say so kindly and point at the topics.
          <EmptyState
            title="Living Maths is having a rest"
            line="It will be back soon. Your topics are ready for you!"
            action={{ label: 'Go to my topics', href: '/learn' }}
          />
        )}
      </div>
    </WidePage>
  );
}
