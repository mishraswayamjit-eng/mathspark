import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';

// The one loading skeleton for /practice/skill-drill. Used by loading.tsx and
// by page.tsx while the topics load, so both show the same placeholder: the
// real header, then rows where the topics will be.
export default function SkillDrillTopicsSkeleton() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Skill drills" backHref="/practice" backLabel="Back to Practise" />
      <div className="max-w-lg mx-auto px-4 pt-5">
        <LoadingState rows={6} shape="card" label="Getting the skill drills ready" />
      </div>
    </div>
  );
}
