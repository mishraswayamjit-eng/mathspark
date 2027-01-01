import { forwardRef, type ReactNode, type Ref } from 'react';
import Link from 'next/link';
import Glyph, { type GlyphValue } from './Glyph';

// The one button. Notebook: 2px ink outline, a hard ink shadow, and it presses
// down into the page (moves 2px, the shadow shrinks to 1px). Adventure: a raised
// button with a 4px bottom edge (and room for it), filled buttons without an
// outline, a glow under the primary; it presses 2px down. All from look tokens
// (.ui-btn in globals.css), so the props are the same in both looks. At least
// 48px tall, label in the body face at weight 800, sentence case.
// With `href` it is a link that looks the same. No hooks, so server and client
// components can both render it (a click handler needs a client component).
//
//   <Button onClick={check}>Check</Button>                    primary (indigo), one per screen
//   <Button variant="secondary" href="/learn">Not now</Button>
//   <Button variant="good" full>Next question</Button>       after a right answer
//   <Button variant="reward">Claim</Button>                  stars and treats only (gold, ink label)
//   <Button variant="quiet">Skip</Button>                    a minor choice: no edge (underlined words in Adventure)
//   <Button icon="play" variant="secondary">Explain it to me</Button>
//   <Button iconEnd="arrow-right">Carry on</Button>
//   <Button variant="onInk">New chat</Button>                             on the ink header bar (label size)
//   <Button icon="chat" hideLabelUnder="tab">Ask Sparky</Button>           icon only on a phone (label still spoken)
//   <Button icon="check" hideIconUnder={440}>I nailed it</Button>          no icon on narrow phones
//
// It forwards `ref` (to the <button> or the link) and the ARIA state props
// (`aria-expanded`, `aria-controls`, `aria-pressed`, `aria-haspopup`, `aria-describedby`).
//
// Disabled: a flat soft fill with muted text and no shadow (not see-through).
// Loading: a spinner, "Please wait" for screen readers, taps blocked.

export type ButtonVariant = 'primary' | 'secondary' | 'good' | 'reward' | 'retry' | 'quiet' | 'onInk';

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
  /** Hide the icons below this width (`440` px, or `tab`): narrow phones get the label alone. */
  hideIconUnder?: 440 | 'tab';
  /** Hide the label below `tab` (or `lap`, for a crowded bar); it stays as the spoken name. Needs `icon`. */
  hideLabelUnder?: 'tab' | 'lap';
  className?: string;
  'aria-label'?: string;
  'aria-expanded'?: boolean;
  'aria-controls'?: string;
  'aria-pressed'?: boolean;
  'aria-haspopup'?: boolean | 'dialog' | 'menu' | 'listbox';
  'aria-describedby'?: string;
}

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'ui-btn-primary hover:bg-action-dark',
  secondary: 'hover:bg-soft',
  good: 'ui-btn-good',
  // Filled buttons take the fill's outline (ink in Notebook, none in Adventure).
  reward: 'bg-star text-ink border-[color:var(--fill-outline)] [--btn-edge:var(--color-sparky-edge)]',
  retry: 'bg-retry text-white border-[color:var(--fill-outline)] [--btn-edge:var(--color-retry-edge)]',
  // A white button with a faint outline (Notebook); underlined words (Adventure): .ui-btn-quiet.
  quiet: 'ui-btn-quiet',
  // On the ink header bar: a white outline and white label, no shadow, and the
  // sunflower focus ring (indigo is too faint on ink). No edge, so no room for one.
  // In PageHeader's right-hand slot from 700px it follows the --onink-* look variables
  // (src/app/globals.css): unchanged on the ink chip in Notebook, a secondary button on the paper in Adventure.
  onInk: 'ui-btn-onink [--focus-ring:var(--color-focus-ring-dark)] [--button-edge-room:0px] bg-transparent border-card/70 text-card shadow-none hover:bg-card/10 active:shadow-none active:translate-x-0 active:translate-y-0 active:scale-95',
};

const ICON_HIDE: Record<440 | 'tab', string> = {
  440: 'hidden min-[440px]:inline-flex',
  tab: 'hidden tab:inline-flex',
};

const LABEL_HIDE: Record<'tab' | 'lap', string> = {
  tab: 'sr-only tab:not-sr-only',
  lap: 'sr-only lap:not-sr-only',
};

// Disabled looks flat, not faded: the label stays readable (muted ink on soft).
const DISABLED = 'disabled:opacity-100 disabled:bg-soft disabled:text-ink-muted disabled:border-line disabled:shadow-none';
// On the ink bar a soft box would glare: a dimmer outline and label, still 7:1.
const DISABLED_ON_INK = 'disabled:opacity-100 disabled:bg-transparent disabled:text-card/70 disabled:border-card/40 disabled:shadow-none';

export function buttonClass(opts: { variant?: ButtonVariant; full?: boolean; className?: string } = {}): string {
  const { variant = 'primary', full = false, className = '' } = opts;
  return [
    // Icons in a button are outline only, as in the mock-ups; pass <Icon tone="…"> for a fill.
    // The on-ink button sits in a header chip: label size and a tighter edge.
    `ui-btn ${variant === 'onInk' ? 'text-label px-3' : 'text-body'} font-extrabold [--icon-fill:transparent]`,
    variant === 'onInk' ? DISABLED_ON_INK : DISABLED,
    VARIANT[variant],
    full ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

function ButtonInner(
  {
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
    hideIconUnder,
    hideLabelUnder,
    className,
    ...aria
  }: ButtonProps,
  ref: Ref<HTMLButtonElement | HTMLAnchorElement>,
) {
  const cls = buttonClass({ variant, full, className });
  const glyph = (value: GlyphValue, size: number) =>
    hideIconUnder ? (
      <span className={ICON_HIDE[hideIconUnder]}>
        <Glyph value={value} size={size} />
      </span>
    ) : (
      <Glyph value={value} size={size} />
    );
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
      {icon ? glyph(icon, 24) : null}
      {hideLabelUnder ? <span className={LABEL_HIDE[hideLabelUnder]}>{children}</span> : children}
      {iconEnd ? glyph(iconEnd, 22) : null}
    </>
  );

  if (href !== undefined && !disabled && !loading) {
    return (
      <Link href={href} onClick={onClick} className={cls} ref={ref as Ref<HTMLAnchorElement>} {...aria}>
        {body}
      </Link>
    );
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={cls}
      ref={ref as Ref<HTMLButtonElement>}
      {...aria}
    >
      {body}
    </button>
  );
}

const Button = forwardRef(ButtonInner);
Button.displayName = 'Button';
export default Button;
