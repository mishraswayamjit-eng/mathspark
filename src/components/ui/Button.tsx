import type { ReactNode } from 'react';
import Link from 'next/link';

// The one button: ink outline, hard shadow, sinks on press, at least 48px tall.
// With `href` it is a link that looks the same. No hooks, so server and client
// components can both render it (a click handler needs a client component).
//
//   <Button onClick={check}>Check</Button>                  primary (indigo), one per screen
//   <Button variant="secondary" href="/learn">Not now</Button>
//   <Button variant="good" full>Next question</Button>     after a right answer
//   <Button variant="reward">Claim</Button>                stars and treats only

export type ButtonVariant = 'primary' | 'secondary' | 'good' | 'reward' | 'retry';

export interface ButtonProps {
  children: ReactNode;
  variant?: ButtonVariant;
  /** Full width of its container. */
  full?: boolean;
  href?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  /** Shows a spinner and blocks taps. */
  loading?: boolean;
  className?: string;
  'aria-label'?: string;
}

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'ui-btn-primary hover:bg-action-dark',
  secondary: 'hover:bg-soft',
  good: 'ui-btn-good',
  reward: 'bg-star text-ink',
  retry: 'bg-retry text-white',
};

export function buttonClass(opts: { variant?: ButtonVariant; full?: boolean; className?: string } = {}): string {
  const { variant = 'primary', full = false, className = '' } = opts;
  return ['ui-btn text-body font-extrabold', VARIANT[variant], full ? 'w-full' : '', className].filter(Boolean).join(' ');
}

export default function Button({
  children,
  variant,
  full,
  href,
  onClick,
  type = 'button',
  disabled = false,
  loading = false,
  className,
  ...rest
}: ButtonProps) {
  const cls = buttonClass({ variant, full, className });
  const label = rest['aria-label'];
  const body = loading ? (
    <>
      <span
        className="inline-block w-5 h-5 border-2 border-transparent border-t-current border-r-current rounded-full animate-spin"
        aria-hidden="true"
      />
      <span className="sr-only">Please wait</span>
    </>
  ) : (
    children
  );

  if (href !== undefined && !disabled && !loading) {
    return (
      <Link href={href} onClick={onClick} className={cls} aria-label={label}>
        {body}
      </Link>
    );
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled || loading} className={cls} aria-label={label}>
      {body}
    </button>
  );
}
