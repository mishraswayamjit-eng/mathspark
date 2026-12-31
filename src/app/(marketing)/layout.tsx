import { NotebookOnly } from '@/lib/look/LookProvider';

// Titles, descriptions and indexing are set by each page (src/lib/seo/site.ts,
// publishedPageMetadata), not here: whatever a layout sets is inherited by every page under it.

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  // The front page is for grown-ups and sits outside the app shell: always the
  // Notebook look, whatever look a child chose on this device.
  return <NotebookOnly>{children}</NotebookOnly>;
}
