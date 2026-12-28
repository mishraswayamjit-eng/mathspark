import type { ReactNode } from 'react';
import Link from 'next/link';

// A square 48px button that holds one icon (close, mute, more). It always needs
// a spoken name. `onDark` is for the ink header.

export interface IconButtonProps {
  label: string;
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  onDark?: boolean;
  disabled?: boolean;
  pressed?: boolean;
}

export default function IconButton({ label, children, href, onClick, onDark = false, disabled = false, pressed }: IconButtonProps) {
  const cls = `ui-iconbtn shrink-0 active:scale-95 transition-transform ${
    onDark ? 'bg-transparent border-white/70 text-white' : ''
  } ${disabled ? 'opacity-45 pointer-events-none' : ''}`;
  if (href !== undefined && !disabled) {
    return (
      <Link href={href} onClick={onClick} aria-label={label} className={cls}>
        <span aria-hidden="true">{children}</span>
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} aria-pressed={pressed} className={cls}>
      <span aria-hidden="true">{children}</span>
    </button>
  );
}
