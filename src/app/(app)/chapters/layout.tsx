import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pick a topic',
  description: 'Pick a maths topic to practise.',
};

export default function ChaptersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
