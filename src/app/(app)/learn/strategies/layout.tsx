import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Strategies',
  description: 'Learn effective problem-solving strategies for maths.',
};

export default function StrategiesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
