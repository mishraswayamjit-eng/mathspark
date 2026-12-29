import LoadingState from '@/components/ui/LoadingState';

// Placeholder for the topic list (Learn and Practise → By topic) in its real
// layout: a group title, then rows in one column on a phone and two from `tab`.
// The second column only exists from `tab`, so a phone hears one announcement.

export default function TopicListSkeleton() {
  return (
    <div aria-busy="true">
      <div className="h-6 w-40 rounded-full bg-line motion-safe:animate-pulse" aria-hidden="true" />
      <div className="h-5 w-28 rounded-full bg-line mt-5 motion-safe:animate-pulse" aria-hidden="true" />
      <div className="grid grid-cols-1 gap-3 mt-3 tab:grid-cols-2 tab:gap-4">
        <LoadingState rows={6} label="Getting your topics ready" />
        <div className="hidden tab:block" aria-hidden="true">
          <LoadingState rows={6} label="Getting your topics ready" />
        </div>
      </div>
    </div>
  );
}
