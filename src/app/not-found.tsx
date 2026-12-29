import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';

// The page for a link that goes nowhere. It sits in the root layout (no app
// shell), so it brings its own paper. Sparky (surprised), one line, one way home.
export default function NotFound() {
  return (
    <div className="min-h-screen bg-paper flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[460px]">
        <Card pop pad="lg">
          <EmptyState
            bare
            mood="surprised"
            title="Page not found"
            line="Sparky looked everywhere but couldn't find this page."
            action={{ label: 'Go home', href: '/home' }}
          />
        </Card>
      </div>
    </div>
  );
}
