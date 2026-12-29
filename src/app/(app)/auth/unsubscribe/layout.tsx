import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Weekly email',
  description: 'Stop or restart the MathSpark weekly email.',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function UnsubscribeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
