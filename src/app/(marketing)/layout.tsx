import type { Metadata } from 'next';
import { NotebookOnly } from '@/lib/look/LookProvider';

export const metadata: Metadata = {
  title: 'MathSpark — Maths Practice & IPM Prep for Grades 4–5',
  description:
    'Adaptive maths practice and IPM exam prep for Grades 4–5: over 5,000 questions with hints and step-by-step solutions, past IPM papers, and Sparky, an AI maths tutor.',
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  // The front page is for grown-ups and sits outside the app shell: always the
  // Notebook look, whatever look a child chose on this device.
  return <NotebookOnly>{children}</NotebookOnly>;
}
