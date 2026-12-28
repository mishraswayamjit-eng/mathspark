// DuoButton — the old name for Button, kept so older screens keep working while
// they are moved over. New code uses `@/components/ui/Button`.
// The variant names are historical: `green` is the primary action (indigo),
// `blue` and `white` are the secondary button, `orange` is a reward, `red` is not-quite.
import type { ReactNode } from 'react';
import Button from '@/components/ui/Button';
import type { ButtonVariant } from '@/components/ui/Button';

export type DuoVariant = 'green' | 'blue' | 'orange' | 'red' | 'white';

interface DuoButtonProps {
  variant?: DuoVariant;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  onClick?: () => void;
  children: ReactNode;
  type?: 'button' | 'submit';
}

const TO_BUTTON: Record<DuoVariant, ButtonVariant> = {
  green: 'primary',
  blue: 'secondary',
  white: 'secondary',
  orange: 'reward',
  red: 'retry',
};

export default function DuoButton({
  variant = 'green',
  disabled = false,
  loading = false,
  fullWidth = false,
  onClick,
  children,
  type = 'button',
}: DuoButtonProps) {
  return (
    <Button
      variant={TO_BUTTON[variant]}
      disabled={disabled}
      loading={loading}
      full={fullWidth}
      onClick={onClick}
      type={type}
      className="min-h-[52px] px-5"
    >
      {children}
    </Button>
  );
}
