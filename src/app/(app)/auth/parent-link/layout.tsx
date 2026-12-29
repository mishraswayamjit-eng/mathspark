import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Parent account',
  description: 'Set up your MathSpark parent account.',
  robots: { index: false, follow: false },
  // The address of this page holds a one-time link: never pass it on to other sites.
  referrer: 'no-referrer',
};

export default function ParentLinkLayout({ children }: { children: React.ReactNode }) {
  return children;
}
