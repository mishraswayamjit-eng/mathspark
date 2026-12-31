import type { Metadata } from 'next';
import { NotebookOnly } from '@/lib/look/LookProvider';

export const metadata: Metadata = {
  title: 'MathSpark — Adaptive Math Learning for IPM & Olympiad Prep',
  description:
    'India\'s smartest IPM & Olympiad prep — adaptive AI tutoring, 100,000+ questions, real exam simulations. Built by competitive math champions.',
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  // The front page is for grown-ups and sits outside the app shell: always the
  // Notebook look, whatever look a child chose on this device.
  return <NotebookOnly>{children}</NotebookOnly>;
}
