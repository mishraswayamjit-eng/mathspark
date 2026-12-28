// The two ways in, shown wherever the marketing page says "Sign in".

export interface SignInChoice {
  label: string;
  line: string;
  href: string;
  emoji: string;
}

export const SIGN_IN_CHOICES: readonly SignInChoice[] = [
  { label: "I'm a student", line: "Your parent's email and your PIN", href: '/student/login', emoji: '🧑‍🎓' },
  { label: "I'm a parent", line: 'Your email and password', href: '/auth/login', emoji: '👋' },
];
