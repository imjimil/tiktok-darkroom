// ──────────────────────────────────────────────
// TikTok Darkroom — Darkroom Button
// ──────────────────────────────────────────────

import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface DarkroomButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}

export function DarkroomButton({
  variant = 'primary',
  size = 'md',
  children,
  className = '',
  disabled,
  ...props
}: DarkroomButtonProps) {
  const base = 'font-mono font-medium tracking-wider uppercase transition-darkroom inline-flex items-center justify-center gap-2';

  const variants = {
    primary: 'bg-dk-red text-white hover:bg-red-600 active:bg-red-700 glow-red',
    secondary: 'bg-dk-surface text-dk-silver border border-dk-silver-dim/30 hover:bg-dk-surface-hover hover:border-dk-silver/50',
    danger: 'bg-transparent text-dk-red border border-dk-red/40 hover:bg-dk-red/10',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-7 py-3 text-base',
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'} ${className}`}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
}
