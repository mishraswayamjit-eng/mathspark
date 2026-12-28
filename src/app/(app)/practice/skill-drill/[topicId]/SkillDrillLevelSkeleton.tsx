import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

// The one loading skeleton for a skill-drill level (the list of sessions).
// Used by loading.tsx and by [levelId]/page.tsx while the sessions load, so
// both show the same placeholder.
export default function SkillDrillLevelSkeleton() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Skill drills" backHref="/practice/skill-drill" backLabel="Back to skill drills" />
      <div className="max-w-lg mx-auto px-4 pt-5">
        <LoadingState rows={4} label="Getting this level ready" />
      </div>
    </div>
  );
}
