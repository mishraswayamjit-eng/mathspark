import { NotebookOnly } from '@/lib/look/LookProvider';

// The grown-up account screens (parent sign-in, parent sign-up, password reset,
// parent links, the weekly email's unsubscribe): always the Notebook look,
// whatever look the child chose on this device (design/PLAYFUL-WORLD-BUILD-PLAN.md,
// decision 3: parents see one calm look). The child's own sign-in
// (/student/login) and sign-up (/start) are not under here and follow the look.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <NotebookOnly>{children}</NotebookOnly>;
}
