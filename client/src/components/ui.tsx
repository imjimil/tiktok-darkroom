import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-cyan text-white hover:brightness-110 dark:text-paper',
  secondary: 'bg-sheet text-ink border border-rule hover:border-ink/30',
  quiet: 'text-muted hover:text-ink underline-offset-4 hover:underline px-0',
  danger: 'bg-sheet text-bad border border-bad/40 hover:bg-bad hover:text-white',
};

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const pad = variant === 'quiet' ? 'h-10' : 'h-12 px-6';
  return (
    <button
      type="button"
      {...rest}
      className={`${pad} inline-flex items-center justify-center gap-2 rounded-lg font-sans font-bold text-base transition-[filter,background-color,border-color,color] duration-150 active:translate-y-px disabled:opacity-40 disabled:pointer-events-none ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm text-muted mb-2">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const active = o.value === value;
          return (
            <label
              key={o.value}
              className={`cursor-pointer h-10 px-4 inline-flex items-center rounded-lg border text-base transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-cyan ${
                active ? 'border-cyan bg-cyan-wash text-ink' : 'border-rule bg-sheet text-muted hover:text-ink'
              }`}
            >
              <input
                type="radio"
                className="sr-only"
                checked={active}
                onChange={() => onChange(o.value)}
              />
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Check({
  checked,
  onChange,
  disabled,
  children,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  children: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <label className={`flex items-start gap-3 py-2 ${disabled ? 'opacity-40' : 'cursor-pointer'}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-5 accent-[rgb(var(--cyan))]"
      />
      <span>
        <span className="block">{children}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function Notice({
  tone = 'info',
  children,
  onDismiss,
}: {
  tone?: 'info' | 'error';
  children: ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-lg border-l-4 px-4 py-3 bg-sheet ${
        tone === 'error' ? 'border-bad' : 'border-cyan'
      }`}
    >
      <p className="flex-1">{children}</p>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="text-muted hover:text-ink text-sm" aria-label="Dismiss">
          Dismiss
        </button>
      )}
    </div>
  );
}

export const fmt = (n: number) => n.toLocaleString();

export function plural(n: number, one: string, many = `${one}s`) {
  return `${fmt(n)} ${n === 1 ? one : many}`;
}
