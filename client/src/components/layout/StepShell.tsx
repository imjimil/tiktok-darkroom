// ──────────────────────────────────────────────
// StepShell + ActionBar
// ──────────────────────────────────────────────
// Mobile-first chrome for stepped flows. Renders a compact header
// (step number, title, optional back), a body slot, and a sticky bottom
// ActionBar on mobile. On desktop the ActionBar becomes inline.
//
// Swipe gestures bridge to Framer Motion's drag="x" for next/prev.
// All animation is transform/opacity-only — never width/height/top/left.

import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft } from '@phosphor-icons/react';
import type { ReactNode } from 'react';

export interface StepDescriptor {
  id: string;
  label: string;
}

interface StepShellProps {
  steps: StepDescriptor[];
  currentStep: string;
  onStepChange?: (id: string) => void;
  title: string;
  eyebrow?: string;
  onBack?: () => void;
  /** Optional right-side header slot (e.g. destructive controls). */
  headerAction?: ReactNode;
  /** Sticky bottom action bar (mobile) / inline action row (desktop). */
  action?: ReactNode;
  children: ReactNode;
  /** Optional left-edge swipe handler — fires when user swipes right > 80px. */
  onSwipeBack?: () => void;
}

const SWIPE_THRESHOLD = 80;

export function StepShell({
  steps,
  currentStep,
  onStepChange,
  title,
  eyebrow,
  onBack,
  headerAction,
  action,
  children,
  onSwipeBack,
}: StepShellProps) {
  const currentIndex = Math.max(0, steps.findIndex((s) => s.id === currentStep));
  const counter = `${String(currentIndex + 1).padStart(2, '0')} / ${String(steps.length).padStart(2, '0')}`;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-dk-bg">
      <header className="sticky top-0 z-30 backdrop-blur-md bg-dk-bg/85 border-b border-black/5">
        <div className="max-w-5xl mx-auto w-full px-4 md:px-10 py-3 md:py-4 flex items-center gap-3 md:gap-4">
          {onBack ? (
            <button
              onClick={onBack}
              aria-label="Back"
              className="w-9 h-9 rounded-full bg-white border border-black/5 flex items-center justify-center text-dk-silver-dim hover:text-dk-silver active:translate-y-[1px] transition-colors shrink-0"
            >
              <ArrowLeft weight="light" className="w-4 h-4" />
            </button>
          ) : (
            <div className="w-9 h-9 shrink-0" aria-hidden />
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">{counter}</span>
              {eyebrow && (
                <span className="font-mono text-[9px] text-dk-silver-dim/70 uppercase tracking-[0.2em] truncate">{eyebrow}</span>
              )}
            </div>
            <p className="font-display italic text-base md:text-lg text-dk-silver leading-tight truncate">{title}</p>
          </div>

          {headerAction && <div className="shrink-0">{headerAction}</div>}

          <StepperChips steps={steps} currentIndex={currentIndex} onStepChange={onStepChange} />
        </div>
      </header>

      <motion.main
        drag={onSwipeBack ? 'x' : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onDragEnd={(_, info) => {
          if (onSwipeBack && info.offset.x > SWIPE_THRESHOLD) onSwipeBack();
        }}
        className="flex-1 w-full"
      >
        <div className="max-w-5xl mx-auto w-full px-4 md:px-10 py-6 md:py-10 pb-32 md:pb-12">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ type: 'spring', stiffness: 100, damping: 20 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.main>

      {action && <ActionBar>{action}</ActionBar>}
    </div>
  );
}

function StepperChips({
  steps,
  currentIndex,
  onStepChange,
}: {
  steps: StepDescriptor[];
  currentIndex: number;
  onStepChange?: (id: string) => void;
}) {
  return (
    <ol className="hidden md:flex items-center gap-2">
      {steps.map((step, idx) => {
        const isActive = idx === currentIndex;
        const isPast = idx < currentIndex;
        return (
          <li key={step.id}>
            <button
              type="button"
              onClick={() => (isPast && onStepChange ? onStepChange(step.id) : undefined)}
              disabled={!isPast}
              className={`px-3 h-7 rounded-full font-mono text-[9px] uppercase tracking-[0.2em] transition-colors duration-300 ${
                isActive
                  ? 'bg-dk-silver text-white'
                  : isPast
                  ? 'bg-white border border-black/10 text-dk-silver-dim hover:text-dk-silver'
                  : 'bg-transparent text-dk-silver-dim/40'
              }`}
            >
              {step.label}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Sticky-on-mobile, in-flow-on-desktop action bar.
 * Place at the bottom of any stepped flow page.
 *
 * Sits above DarkroomShell's mobile nav pill (which lives at `bottom-6`
 * with `h-16`) — so we offset by `bottom-24` on mobile.
 */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div
      className="fixed md:sticky bottom-24 md:bottom-0 inset-x-0 z-30 md:z-auto pointer-events-none"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="max-w-5xl mx-auto w-full px-4 md:px-10 pb-2 md:pb-6">
        <div className="pointer-events-auto bg-white/95 backdrop-blur-md border border-black/5 rounded-[1.75rem] shadow-diffused p-3 md:p-4 flex items-center gap-3">
          {children}
        </div>
      </div>
    </div>
  );
}
