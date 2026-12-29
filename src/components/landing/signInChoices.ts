// The two ways in, shown wherever the marketing page says "Sign in".

import type { IconName } from '@/components/ui/Icon';

export interface SignInChoice {
  label: string;
  line: string;
  href: string;
  /** The drawn icon beside the choice. */
  icon: IconName;
}

export const SIGN_IN_CHOICES: readonly SignInChoice[] = [
  { label: "I'm a student", line: "Your parent's email and your PIN", href: '/student/login', icon: 'child' },
  { label: "I'm a parent", line: 'Your email and password', href: '/auth/login', icon: 'parent' },
];
