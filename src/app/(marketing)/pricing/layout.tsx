import type { Metadata } from 'next';
import { NotebookOnly } from '@/lib/look/LookProvider';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import { publishedPageMetadata } from '@/lib/seo/site';

const WORDS = {
  title: 'Plans and Pricing | MathSpark',
  description: 'Compare MathSpark plans for Grade 4 and 5 maths practice and IPM prep.',
};

// While the monetization switch is off, /pricing only sends visitors to the front page:
// it is not a published route (src/lib/seo/site.ts), so it keeps the root's noindex.
export const metadata: Metadata = MONETIZATION_ENABLED
  ? publishedPageMetadata('/pricing', WORDS)
  : { title: { absolute: WORDS.title }, description: WORDS.description };

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  // Grown-up page: always the Notebook look, whatever the child chose.
  return <NotebookOnly>{children}</NotebookOnly>;
}
