import type { ReactNode } from 'react';
import Link from 'next/link';
import Glyph, { type GlyphValue } from './Glyph';

// A square 48px button that holds one icon (close, sound, hint, the pad). It
// always needs a spoken name (`label`).
//
//   <IconButton label="Close" icon="close" onClick={close} />
//   <IconButton label="Working pad" icon="pencil-pad" pressed={padOpen} onClick={togglePad} />
//   <IconButton label="Replay" icon="replay" raised />       ink outline + hard shadow (player controls)
//   <IconButton label="Pause" icon="pause" primary />          filled indigo, like the primary Button (the one main control)
//   <IconButton label="Close" onClick={close}>✕</IconButton>  legacy: any child (text or emoji)
//
// Plain: white with a line outline (Adventure: the line-strong outline and a 4px
// bottom edge). `raised`: ink outline and the button's hard shadow (Adventure: its
// bottom edge), pressing down like a Button. `primary`: filled indigo with a white icon, drawn exactly as the
// primary Button in each look (ink outline + hard shadow in Notebook; the indigo bottom edge and glow in
// Adventure). The icon sits above the edge. `pressed`: lit (action wash, ink outline),
// announced as a toggle. `onDark` is for the ink header bar on a phone.
// Disabled: flat (soft fill, muted icon), never see-through.

export interface IconButtonProps {
  label: string;
  /** A drawn icon name, or an element. Takes the place of `children`. */
  icon?: GlyphValue;
  /** Legacy content (a character or emoji). Use `icon` in new code. */
  children?: ReactNode;
  href?: string;
  onClick?: () => void;
  onDark?: boolean;
  disabled?: boolean;
  pressed?: boolean;
  /** Ink outline and hard shadow, like a Button. */
  raised?: boolean;
  /** Filled indigo, like the primary Button: the one main control in a group (play/pause). */
  primary?: boolean;
  /** Extra classes (placement, a breakpoint that hides it: `lap:hidden`). */
  className?: string;
}

export default function IconButton({
  label,
  icon,
  children,
  href,
  onClick,
  onDark = false,
  disabled = false,
  pressed,
  raised = false,
  primary = false,
  className = '',
}: IconButtonProps) {
  // Disabled is flat, not faded (as Button): a soft fill, muted icon, no shadow.
  const look = disabled
    ? onDark
      ? 'bg-transparent border-white/40 text-white/60 [--icon-fill:transparent]'
      : 'bg-soft border-line text-ink-muted [--icon-fill:transparent]'
    : onDark
    ? 'bg-transparent border-white/70 text-white [--icon-fill:transparent]'
    : pressed
      ? 'bg-action-soft border-line-strong [--icon-fill:var(--color-icon-action)]'
      : primary
        ? 'ui-iconbtn-primary ui-press [--icon-fill:transparent]'
      : raised
        ? 'border-line-strong ui-edge ui-press pb-[var(--button-edge-room)] [--icon-fill:transparent]'
        : 'ui-iconbtn-plain hover:border-line-strong [--icon-fill:transparent]';
  const cls = [
    'ui-iconbtn shrink-0 rounded-control transition-[transform,box-shadow,border-color] duration-150',
    // On ink the indigo focus ring is too faint: sunflower instead.
    onDark ? '[--focus-ring:var(--color-focus-ring-dark)]' : '',
    raised || primary || onDark || pressed || disabled ? '' : 'active:scale-95',
    look,
    disabled ? 'pointer-events-none' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  const inner = <span aria-hidden="true" className="inline-flex">{icon ? <Glyph value={icon} size={26} /> : children}</span>;

  if (href !== undefined && !disabled) {
    return (
      <Link href={href} onClick={onClick} aria-label={label} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} aria-pressed={pressed} className={cls}>
      {inner}
    </button>
  );
}
