import type { ReactNode } from 'react';
import Link from 'next/link';
import Glyph, { type GlyphValue } from './Glyph';

// A square 48px button that holds one icon (close, sound, hint, the pad). It
// always needs a spoken name (`label`).
//
//   <IconButton label="Close" icon="close" onClick={close} />
//   <IconButton label="Working pad" icon="pencil-pad" pressed={padOpen} onClick={togglePad} />
//   <IconButton label="Replay" icon="replay" raised />       ink outline + hard shadow (player controls)
//   <IconButton label="Close" onClick={close}>✕</IconButton>  legacy: any child (text or emoji)
//
// Plain: white with a line outline. `raised`: ink outline and the button's hard
// shadow, pressing down like a Button. `pressed`: lit (action wash, ink outline),
// announced as a toggle. `onDark` is for the ink header bar on a phone.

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
}: IconButtonProps) {
  const look = onDark
    ? 'bg-transparent border-white/70 text-white [--icon-fill:transparent]'
    : pressed
      ? 'bg-action-soft border-ink [--icon-fill:var(--color-icon-action)]'
      : raised
        ? 'border-ink shadow-hard-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-hard-xs [--icon-fill:transparent]'
        : 'hover:border-ink [--icon-fill:transparent]';
  const cls = [
    'ui-iconbtn shrink-0 rounded-control transition-[transform,box-shadow,border-color] duration-150',
    raised || onDark || pressed ? '' : 'active:scale-95',
    look,
    disabled ? 'opacity-45 pointer-events-none' : '',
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
