import type { Metadata } from 'next';

// Words only: the page is unchanged. Sign-in pages keep the root layout's noindex
// (src/lib/seo/site.ts).
export const metadata: Metadata = {
  title: 'Student Sign In',
  description: "Sign in to MathSpark with your parent's email address and your 4-digit PIN.",
};

export default function StudentLoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
