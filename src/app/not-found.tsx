import ErrorScreen from '@/components/ui/ErrorScreen';

// The page for a link that goes nowhere. It sits in the root layout (no app
// shell), so it brings its own paper. Sparky (surprised), one line, one way home.
export default function NotFound() {
  return (
    <ErrorScreen
      layout="screen"
      mood="surprised"
      title="Page not found"
      line="Sparky looked everywhere but couldn't find this page."
      action={{ label: 'Go home', href: '/home' }}
    />
  );
}
