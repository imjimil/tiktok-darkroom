import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { motion } from 'framer-motion';
import { WarningCircle, Info, X } from '@phosphor-icons/react';

export const spring = { type: 'spring', stiffness: 110, damping: 20 } as const;

export const fmt = (n: number) => n.toLocaleString();
export const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

type Tone = 'dark' | 'light' | 'ghost';
// Written out in full so the CSS build keeps them.
const TONE_CLASS: Record<Tone, string> = { dark: 'pill-dark', light: 'pill-light', ghost: 'pill-ghost' };

export function Pill({
  tone = 'dark',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button type="button" {...rest} className={`pill ${TONE_CLASS[tone]} ${className}`}>
      {children}
    </button>
  );
}

/** Apple-style segmented control with a sliding thumb. */
export function Segmented<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  disabled,
  fill,
}: {
  fill?: boolean;
  id: string;
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`${fill ? 'flex w-full sm:inline-flex sm:w-fit' : 'inline-flex'} max-w-full bg-dk-surface-hover/70 border border-black/5 rounded-full p-1 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`relative ${fill ? 'flex-1 sm:flex-none' : ''} h-10 px-3 sm:px-4 md:px-5 rounded-full font-body text-sm whitespace-nowrap transition-colors duration-300 ${
              active ? 'text-dk-silver' : 'text-dk-silver-dim hover:text-dk-silver'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                transition={spring}
                className="absolute inset-0 rounded-full bg-white shadow-[0_2px_8px_-2px_rgba(0,0,0,0.12)] border border-black/5"
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Rounded chip toggle (favorites / likes). */
export function Chip({
  checked,
  onChange,
  disabled,
  icon,
  label,
  count,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`h-12 pl-4 pr-5 rounded-full border inline-flex items-center gap-3 transition-all duration-300 disabled:opacity-40 ${
        checked ? 'bg-dk-silver text-white border-dk-silver shadow-diffused' : 'bg-white text-dk-silver-dim border-black/5 hover:text-dk-silver'
      }`}
    >
      {icon}
      <span className="font-body text-sm">{label}</span>
      <span className={`font-mono text-[11px] tabular ${checked ? 'text-white/70' : 'text-dk-silver-dim'}`}>{fmt(count)}</span>
    </button>
  );
}

export function Stat({
  label,
  value,
  accent,
  hint,
}: {
  label: string;
  value: number | string;
  accent?: boolean;
  hint?: string;
}) {
  return (
    <div className="min-w-0">
      <p className="eyebrow mb-2 leading-snug">{label}</p>
      <p className={`font-display italic text-3xl md:text-4xl leading-none tabular ${accent ? 'text-dk-rose' : 'text-dk-silver'}`}>
        {typeof value === 'number' ? fmt(value) : value}
      </p>
      {hint && <p className="font-body text-xs text-dk-silver-dim mt-2">{hint}</p>}
    </div>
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
  const Icon = tone === 'error' ? WarningCircle : Info;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-[1.25rem] p-4 md:p-5 border ${
        tone === 'error' ? 'bg-red-50/80 border-red-100' : 'bg-white border-black/5 shadow-diffused'
      }`}
    >
      <Icon weight="light" className={`w-5 h-5 shrink-0 mt-0.5 ${tone === 'error' ? 'text-dk-bad' : 'text-dk-rose'}`} />
      <div className="flex-1 font-body text-sm text-dk-silver leading-relaxed">{children}</div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="w-8 h-8 -m-1 rounded-full flex items-center justify-center text-dk-silver-dim hover:bg-black/5">
          <X weight="bold" className="w-3.5 h-3.5" />
        </button>
      )}
    </motion.div>
  );
}

export function Spinner({ className = '' }: { className?: string }) {
  return <span className={`inline-block w-5 h-5 border-2 border-dk-rose border-t-transparent rounded-full animate-spin ${className}`} />;
}
