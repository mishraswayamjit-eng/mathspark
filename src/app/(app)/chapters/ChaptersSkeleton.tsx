import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import TopicListSkeleton from '@/components/topics/TopicListSkeleton';

// The one placeholder for /chapters. Used by both loading.tsx (while the route
// loads) and page.tsx (until the child's grade is known), so the child sees a
// single placeholder in the page's real layout: the header, the grade picker's
// place, then topic rows (one column on a phone, two from `tab`).
export default function ChaptersSkeleton() {
  return (
    <WidePage className="max-w-[1240px] min-h-screen pb-24 tab:pb-12">
      <PageHeader title="Pick a topic to practise" backHref="/practice" backLabel="Back to Practise" />
      <div className="px-4 pt-5 tab:pt-1 space-y-6">
        <div className="h-[72px] rounded-card border-outline border-line bg-card shadow-card motion-safe:animate-pulse tab:max-w-[480px]" aria-hidden="true" />
        <TopicListSkeleton />
      </div>
    </WidePage>
  );
}
