import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Parent email',
  description: 'Confirm the new email for your MathSpark parent account.',
  robots: { index: false, follow: false },
  // The address of this page holds a one-time link: never pass it on to other sites.
  referrer: 'no-referrer',
};

export default function ConfirmNewEmailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
