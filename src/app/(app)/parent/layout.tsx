import { NotebookOnly } from '@/lib/look/LookProvider';

// The parent area is for grown-ups: always the Notebook look, whatever the child
// chose (design/PLAYFUL-WORLD-BUILD-PLAN.md, decision 3). See NotebookOnly.
export default function ParentLayout({ children }: { children: React.ReactNode }) {
  return <NotebookOnly>{children}</NotebookOnly>;
}
