import LoadingState from '@/components/ui/LoadingState';
import ParentFrame from '../_parts/ParentFrame';
import { ReportLayout } from './ChildReport';

// The one placeholder for a child's progress report: loading.tsx (while the
// route loads) and page.tsx (while the report arrives) both show it, so the
// two never show one after the other. It uses the report's own layout: one
// column on a phone, two panes on a tablet, three areas on a laptop.
export default function ReportSkeleton() {
  return (
    <ParentFrame
      header={{ title: 'Progress report', backHref: '/parent/dashboard?view=manage', backLabel: 'Back to the parent dashboard' }}
    >
      <ReportLayout
        glance={<LoadingState rows={2} shape="card" label="Getting the progress report ready" />}
        topics={
          <div className="hidden tab:block" aria-hidden="true">
            <LoadingState rows={5} />
          </div>
        }
        actions={
          <div className="hidden lap:block" aria-hidden="true">
            <LoadingState rows={2} shape="card" />
          </div>
        }
      />
    </ParentFrame>
  );
}
