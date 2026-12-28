import EmptyState from '@/components/ui/EmptyState';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-6">
      <EmptyState
        bare
        mood="thinking"
        title="Page not found"
        line="Sparky looked everywhere but couldn't find this page."
        action={{ label: 'Go home', href: '/home' }}
      />
    </div>
  );
}
