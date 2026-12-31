import type { ChangeEvent, ReactNode } from 'react';

// A text box with a visible label, an optional help line and a clear focus
// state (the app-wide 3px focus outline plus an action-coloured border).
// Shared by the sign-in, account and onboarding screens.

export const inputClass =
  'w-full min-h-[52px] bg-card border-2 border-line-control rounded-control px-4 py-3 text-body text-ink ' +
  'placeholder:text-ink-muted hover:border-line-strong focus:border-action transition-colors';

export interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'email' | 'password' | 'tel';
  /** One short line under the box. */
  help?: ReactNode;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: 'text' | 'email' | 'numeric' | 'tel';
  name?: string;
  required?: boolean;
  autoFocus?: boolean;
  minLength?: number;
  maxLength?: number;
  /** Marks the box as the one to fix. */
  invalid?: boolean;
  /** Extra classes for the box itself (for example a spaced-out PIN). */
  inputClassName?: string;
}

export default function Field({
  id, label, value, onChange, type = 'text', help, placeholder, autoComplete, inputMode,
  name, required, autoFocus, minLength, maxLength, invalid = false, inputClassName = '',
}: FieldProps) {
  const helpId = help ? `${id}-help` : undefined;
  return (
    <div>
      <label htmlFor={id} className="block text-label font-extrabold text-ink mb-1.5">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        required={required}
        autoFocus={autoFocus}
        minLength={minLength}
        maxLength={maxLength}
        aria-invalid={invalid || undefined}
        aria-describedby={helpId}
        className={`${inputClass} ${invalid ? 'border-retry' : ''} ${inputClassName}`}
      />
      {help ? (
        <p id={helpId} className="text-caption text-ink-muted mt-1.5">
          {help}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A 4-digit PIN box: numbers only, large and spaced out. `large` makes it the
 * big notebook PIN box of the front door (onboarding, child sign-in).
 */
export function PinField({ large = false, ...props }: Omit<FieldProps, 'type' | 'inputMode' | 'maxLength' | 'placeholder' | 'onChange'> & {
  onChange: (pin: string) => void;
  large?: boolean;
}) {
  return (
    <Field
      {...props}
      type="password"
      inputMode="numeric"
      maxLength={4}
      placeholder="••••"
      onChange={(v) => props.onChange(v.replace(/\D/g, '').slice(0, 4))}
      inputClassName={
        large
          ? 'min-h-[68px] text-display font-extrabold text-center tracking-[0.6em] pl-[calc(1rem_+_0.6em)] shadow-hard-sm'
          : 'text-heading font-extrabold text-center tracking-[0.5em]'
      }
    />
  );
}

/** The message under a form when something needs another go. Announced to screen readers. */
export function FormMessage({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-label font-bold text-ink bg-retry-soft border-2 border-retry rounded-control px-3 py-2 text-center">
      {children}
    </p>
  );
}
