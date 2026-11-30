import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { WarningCircle, Info, X } from '@phosphor-icons/react';

export const spring = { type: 'spring', stiffness: 110, damping: 20 } as const;

export const fmt = (n: number) => n.toLocaleString();
export const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

/** A number that counts to its new value, so a change is visible as a change. */
export function Count({ value, className = '' }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current;
    if (reduce || from === value) {
      shown.current = value;
      el.textContent = fmt(value);
      return;
    }
    const controls = animate(from, value, {
      duration: Math.min(0.9, 0.35 + Math.abs(value - from) * 0.02),
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        shown.current = Math.round(v);
        el.textContent = fmt(shown.current);
      },
    });
    return () => controls.stop();
  }, [value, reduce]);
  return (
    <span ref={ref} className={`tabular ${className}`}>
      {fmt(shown.current)}
    </span>
  );
}

/** A grease-pencil tick that draws itself: the same hand as the logo's loop. */
export function DrawnCheck({ className = '' }: { className?: string }) {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <motion.path
        d="M6.5 17.2C8.6 18.6 10.9 20.9 12.6 23.6C15.6 16.4 20.2 10.6 26.2 6.8"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.7, delay: 0.25, ease: [0.65, 0, 0.35, 1] }}
      />
    </svg>
  );
}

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
            className={`relative ${fill ? 'flex-1 sm:flex-none' : ''} h-10 px-3 sm:px-4 md:px-5 rounded-full text-sm whitespace-nowrap transition-colors duration-300 ${
              active ? 'text-dk-silver font-semibold' : 'text-dk-silver-dim hover:text-dk-silver font-medium'
            }`}
            style={{ fontStretch: '108%' }}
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
      <span key={String(checked)} className={checked ? 'pop inline-flex' : 'inline-flex'}>{icon}</span>
      <span className="text-sm font-semibold" style={{ fontStretch: '108%' }}>{label}</span>
      <span className={`text-sm tabular ${checked ? 'text-white/70' : 'text-dk-silver-dim'}`}>{fmt(count)}</span>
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
      <p className="label mb-2.5">{label}</p>
      <p className={`t-num text-[1.75rem] md:text-[2.25rem] ${accent ? 'text-dk-rose' : 'text-dk-silver'}`} style={{ fontStretch: '100%', letterSpacing: '-0.03em' }}>
        {typeof value === 'number' ? <Count value={value} /> : value}
      </p>
      {hint && <p className="text-xs text-dk-silver-dim mt-2">{hint}</p>}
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
      <div className="flex-1 text-sm text-dk-silver leading-relaxed">{children}</div>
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
