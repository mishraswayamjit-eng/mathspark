import type { Metadata } from 'next';
import { NotebookOnly } from '@/lib/look/LookProvider';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Choose a MathSpark plan that fits your learning needs.',
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  // Grown-up page: always the Notebook look, whatever the child chose.
  return <NotebookOnly>{children}</NotebookOnly>;
}
