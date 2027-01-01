import type { Metadata } from 'next';

// Words only: the page is unchanged. Onboarding is not a published route
// (src/lib/seo/site.ts), so it keeps the root layout's noindex.
export const metadata: Metadata = {
  title: 'Free 5-Question Maths Quiz',
  description:
    'Pick your grade and answer 5 maths questions to see where to start. No sign-up is needed for the quiz; create an account at the end to save progress.',
};

export default function StartLayout({ children }: { children: React.ReactNode }) {
  return children;
}
