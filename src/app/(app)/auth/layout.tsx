import { NotebookOnly } from '@/lib/look/LookProvider';

// The grown-up account screens (parent sign-in, parent sign-up, password reset,
// parent links, the weekly email's unsubscribe): always the Notebook look,
// whatever look the child chose on this device (design/PLAYFUL-WORLD-BUILD-PLAN.md,
// decision 3: parents see one calm look). Every page before sign-in is Notebook anyway
// (appLook() in src/lib/look/switch.ts); this also keeps these screens Notebook for a
// signed-in child (a parent signing in on the child's device).
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <NotebookOnly>{children}</NotebookOnly>;
}
