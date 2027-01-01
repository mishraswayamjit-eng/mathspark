import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Parent Sign In',
  description: 'Sign in to your MathSpark parent account with your email address and password.',
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
