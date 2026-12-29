import type { ReactNode } from 'react';
import Link from 'next/link';
import Glyph, { type GlyphValue } from './Glyph';

// The one button (Notebook look): 2px ink outline, a hard ink shadow, and it
// presses down into the page (moves 2px, the shadow shrinks to 1px). At least
// 48px tall, label in the body face at weight 800, sentence case.
// With `href` it is a link that looks the same. No hooks, so server and client
// components can both render it (a click handler needs a client component).
//
//   <Button onClick={check}>Check</Button>                    primary (indigo), one per screen
//   <Button variant="secondary" href="/learn">Not now</Button>
//   <Button variant="good" full>Next question</Button>       after a right answer
//   <Button variant="reward">Claim</Button>                  stars and treats only (gold, ink label)
//   <Button variant="quiet">Skip</Button>                    no shadow, line outline: a minor choice
//   <Button icon="play" variant="secondary">Explain it to me</Button>
//   <Button iconEnd="arrow-right">Carry on</Button>
//
// Disabled: a flat soft fill with muted text and no shadow (not see-through).
// Loading: a spinner, "Please wait" for screen readers, taps blocked.

export type ButtonVariant = 'primary' | 'secondary' | 'good' | 'reward' | 'retry' | 'quiet';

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
  /** A drawn icon before the label: an icon name (`"play"`) or an element. */
  icon?: GlyphValue;
  /** A drawn icon after the label (`"arrow-right"` for "go on"). */
  iconEnd?: GlyphValue;
  className?: string;
  'aria-label'?: string;
}

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'ui-btn-primary hover:bg-action-dark',
  secondary: 'hover:bg-soft',
  good: 'ui-btn-good',
  reward: 'bg-star text-ink',
  retry: 'bg-retry text-white',
  quiet: 'border-line shadow-none hover:border-ink active:shadow-none',
};

// Disabled looks flat, not faded: the label stays readable (muted ink on soft).
const DISABLED = 'disabled:opacity-100 disabled:bg-soft disabled:text-ink-muted disabled:border-line disabled:shadow-none';

export function buttonClass(opts: { variant?: ButtonVariant; full?: boolean; className?: string } = {}): string {
  const { variant = 'primary', full = false, className = '' } = opts;
  return [
    // Icons in a button are outline only, as in the mock-ups; pass <Icon tone="…"> for a fill.
    'ui-btn text-body font-extrabold [--icon-fill:transparent]',
    DISABLED,
    VARIANT[variant],
    full ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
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
  icon,
  iconEnd,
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
    <>
      {icon ? <Glyph value={icon} size={24} /> : null}
      {children}
      {iconEnd ? <Glyph value={iconEnd} size={22} /> : null}
    </>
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
