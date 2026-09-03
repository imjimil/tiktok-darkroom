// ──────────────────────────────────────────────
// IngestHub
// ──────────────────────────────────────────────
// Stepped (mobile) / continuous-scroll (desktop) flow for getting from
// "no data" to "ready to develop". The shell is StepShell on mobile;
// desktop sees the same three logical steps rendered inline so power
// users keep everything visible.

import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, FileArrowDown, MagnifyingGlass, ArrowCounterClockwise } from '@phosphor-icons/react';
import { useIngestionStore } from '../../stores/useIngestionStore';
import { useExtractionStore } from '../../stores/useExtractionStore';
import { useUIStore } from '../../stores/useUIStore';
import { countByCategory, dateBounds } from '../../services/linkFilters';
import { ArchiveIdentityStrip } from './ArchiveIdentityStrip';
import { FilmGateToggles } from './FilmGateToggles';
import { TimeRangeFilter } from './TimeRangeFilter';
import { DiffReviewPanel } from './DiffReviewPanel';
import { CreatorLookupPanel } from './CreatorLookupPanel';
import { ExportDropPanel } from './ExportDropPanel';
import { ReuploadDecisionPanel } from './ReuploadDecisionPanel';
import { StepShell, type StepDescriptor } from '../layout/StepShell';

type StepId = 'source' | 'configure' | 'review';

const STEPS: StepDescriptor[] = [
  { id: 'source', label: '01 Source' },
  { id: 'configure', label: '02 Configure' },
  { id: 'review', label: '03 Review' },
];

export function IngestHub() {
  const mode = useIngestionStore((s) => s.mode);
  const setMode = useIngestionStore((s) => s.setMode);
  const status = useIngestionStore((s) => s.status);
  const identity = useIngestionStore((s) => s.identity);
  const favorites = useIngestionStore((s) => s.favorites);
  const likes = useIngestionStore((s) => s.likes);
  const rawLinks = useIngestionStore((s) => s.rawLinks);
  const parsedLinks = useIngestionStore((s) => s.parsedLinks);
  const config = useIngestionStore((s) => s.ingestConfig);
  const diff = useIngestionStore((s) => s.diff);
  const reuploadState = useIngestionStore((s) => s.reuploadState);
  const clearData = useIngestionStore((s) => s.clearData);
  const hardReset = useIngestionStore((s) => s.hardReset);

  const startExtraction = useExtractionStore((s) => s.startExtraction);
  const setViewMode = useUIStore((s) => s.setViewMode);

  const counts = useMemo(
    () => countByCategory(favorites, likes, config.timeRange),
    [favorites, likes, config.timeRange],
  );
  const bounds = useMemo(() => dateBounds(rawLinks), [rawLinks]);

  const isReady = status === 'parsed' && rawLinks.length > 0 && identity !== null;
  const hasBaseline = !!diff?.baselineKind;
  const hasMatches = parsedLinks.length > 0;

  const [step, setStep] = useState<StepId>('source');
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    if (isReady && step === 'source') setStep('configure');
    if (!isReady && step !== 'source') setStep('source');
  }, [isReady, step]);

  const handleDevelop = (developMode: 'delta' | 'all') => {
    if (!hasMatches) return;
    if (developMode === 'delta' && diff && diff.added.length > 0) {
      useIngestionStore.setState({ parsedLinks: diff.added, queueScope: 'difference' });
    } else {
      useIngestionStore.setState({ queueScope: 'full' });
    }
    void startExtraction();
    setViewMode('queue');
  };

  const goBack = () => {
    if (step === 'review') setStep('configure');
    else if (step === 'configure') setStep('source');
  };

  const handleHardReset = async () => {
    await hardReset({ wipeDiskManifest: true });
    setConfirmingReset(false);
    setStep('source');
  };

  // ── Step bodies ──

  const sourceBody = (
    <SourcePane mode={mode} setMode={setMode} disabled={status === 'parsing'} layoutScope="mobile" />
  );

  const configureBody = isReady && identity ? (
    <div className="flex flex-col gap-6 md:gap-8">
      <div className="md:hidden">
        {mode === 'export' && <ExportDropPanel />}
      </div>
      <ArchiveIdentityStrip
        identity={identity}
        rawCount={rawLinks.length}
        filteredCount={parsedLinks.length}
        earliest={bounds?.earliest ?? null}
        latest={bounds?.latest ?? null}
      />
      {mode === 'export' && (
        <FilmGateToggles
          favoritesCount={favorites.length}
          likesCount={likes.length}
          favoritesWindowed={counts.favorites}
          likesWindowed={counts.likes}
        />
      )}
      <TimeRangeFilter
        links={rawLinks}
        earliest={bounds?.earliest ?? null}
        latest={bounds?.latest ?? null}
      />
    </div>
  ) : null;

  const reviewBody = isReady && identity ? (
    <div className="flex flex-col gap-6 md:gap-8">
      {mode === 'export' && reuploadState && <ReuploadDecisionPanel state={reuploadState} />}
      {mode === 'export' && hasBaseline && diff && (
        <DiffReviewPanel
          diff={diff}
          filteredCount={parsedLinks.length}
          onDevelopDelta={() => handleDevelop('delta')}
          onDevelopAll={() => handleDevelop('all')}
        />
      )}
      {(mode === 'creator' || !hasBaseline) && (
        <DevelopCta
          hasMatches={hasMatches}
          parsedCount={parsedLinks.length}
          showAddOlderHint={mode === 'export'}
          onClear={clearData}
          onDevelop={() => handleDevelop('all')}
        />
      )}
    </div>
  ) : null;

  // ── Desktop ──

  const desktop = (
    <div className="hidden md:block min-h-[100dvh] w-full bg-dk-bg">
      <div className="max-w-5xl mx-auto w-full px-10 py-12 lg:py-16 flex flex-col gap-10 lg:gap-12">
        <header className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-6">
          <div>
            <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-3">Source</p>
            <h2 className="font-display italic text-4xl md:text-5xl lg:text-6xl text-dk-silver leading-[0.95]">
              Load the negatives.
            </h2>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <ModeSwitch mode={mode} onChange={setMode} disabled={status === 'parsing'} layoutScope="desktop" />
            {(isReady || identity) && (
              <StartOverButton
                confirming={confirmingReset}
                onConfirm={handleHardReset}
                onRequest={() => setConfirmingReset(true)}
                onCancel={() => setConfirmingReset(false)}
              />
            )}
          </div>
        </header>

        <section className="flex flex-col gap-8">{sourceBody}</section>

        {isReady && (
          <>
            <SectionDivider label="02 Configure" />
            <section>{configureBody}</section>
            <SectionDivider label="03 Review" />
            <section>{reviewBody}</section>
          </>
        )}
      </div>
    </div>
  );

  // ── Mobile stepper ──

  const stepperAction = (() => {
    if (step === 'source') return null;
    if (step === 'configure') {
      return (
        <>
          <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] flex-1 truncate">
            {hasMatches ? `${parsedLinks.length.toLocaleString()} match filter` : 'No matches — widen filter'}
          </span>
          <button
            onClick={() => setStep('review')}
            disabled={!hasMatches}
            className="h-11 px-5 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-colors duration-500 flex items-center gap-2 active:translate-y-[1px] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Continue
            <ArrowRight weight="bold" className="w-3.5 h-3.5" />
          </button>
        </>
      );
    }
    return (
      <>
        <button
          onClick={() => setStep('configure')}
          className="h-11 px-4 text-dk-silver-dim hover:text-dk-silver rounded-full font-body text-sm hover:bg-black/5 transition-colors duration-500"
        >
          Back
        </button>
        <button
          onClick={() => handleDevelop(hasBaseline && diff && diff.added.length > 0 ? 'delta' : 'all')}
          disabled={!hasMatches || (hasBaseline && (diff?.added.length ?? 0) === 0)}
          className="h-11 flex-1 px-5 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-colors duration-500 flex items-center justify-center gap-2 active:translate-y-[1px] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {hasBaseline && diff && diff.added.length > 0
            ? `Difference · ${diff.added.length.toLocaleString()}`
            : hasMatches
              ? `Entire export · ${parsedLinks.length.toLocaleString()}`
              : 'Develop'}
          <ArrowRight weight="bold" className="w-3.5 h-3.5" />
        </button>
      </>
    );
  })();

  const stepBody =
    step === 'source' ? sourceBody : step === 'configure' ? configureBody : reviewBody;

  const stepTitle =
    step === 'source'
      ? 'Load the negatives'
      : step === 'configure'
      ? 'Configure the develop'
      : hasBaseline
        ? 'The difference'
        : 'Entire export';

  const eyebrow = identity?.handle ? `@${identity.handle}` : undefined;

  const mobile = (
    <div className="md:hidden">
      <StepShell
        steps={STEPS}
        currentStep={step}
        title={stepTitle}
        eyebrow={eyebrow}
        onBack={step === 'source' ? undefined : goBack}
        onSwipeBack={step === 'source' ? undefined : goBack}
        headerAction={
          (isReady || identity) ? (
            <StartOverButton
              confirming={confirmingReset}
              onConfirm={handleHardReset}
              onRequest={() => setConfirmingReset(true)}
              onCancel={() => setConfirmingReset(false)}
              compact
            />
          ) : null
        }
        action={stepperAction ?? undefined}
      >
        {stepBody}
      </StepShell>
    </div>
  );

  return (
    <>
      {mobile}
      {desktop}
    </>
  );
}

// ──────────────────────────────────────────────
// Pieces
// ──────────────────────────────────────────────

function SourcePane({
  mode,
  setMode,
  disabled,
  layoutScope,
}: {
  mode: 'export' | 'creator';
  setMode: (m: 'export' | 'creator') => void;
  disabled?: boolean;
  layoutScope: 'mobile' | 'desktop';
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="md:hidden">
        <ModeSwitch mode={mode} onChange={setMode} disabled={disabled} layoutScope={layoutScope} />
      </div>

      <AnimatePresence mode="wait">
        {mode === 'export' && (
          <motion.div
            key="export-drop"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          >
            <ExportDropPanel />
          </motion.div>
        )}

        {mode === 'creator' && (
          <motion.div
            key="creator-input"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          >
            <CreatorLookupPanel />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DevelopCta({
  hasMatches,
  parsedCount,
  showAddOlderHint,
  onClear,
  onDevelop,
}: {
  hasMatches: boolean;
  parsedCount: number;
  showAddOlderHint?: boolean;
  onClear: () => void;
  onDevelop: () => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between bg-white border border-black/5 rounded-[2rem] p-6 md:p-8 shadow-diffused">
      <div>
        <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-2">
          {hasMatches ? 'Entire export' : 'Filter too narrow'}
        </p>
        <p className="font-display italic text-2xl text-dk-silver">
          {hasMatches ? (
            <>
              Download all <span className="text-dk-accent">{parsedCount.toLocaleString()}</span>{' '}
              {parsedCount === 1 ? 'post' : 'posts'}
            </>
          ) : (
            <>No posts match. Widen the window.</>
          )}
        </p>
        {showAddOlderHint && hasMatches && (
          <p className="font-body text-sm text-dk-silver-dim leading-relaxed mt-3 max-w-md">
            Drop an older export above if you already developed one — we&apos;ll switch to the
            difference only.
          </p>
        )}
      </div>
      <div className="flex gap-3">
        <button
          onClick={onClear}
          className="h-12 px-5 text-dk-silver-dim hover:text-dk-silver rounded-full font-body text-sm hover:bg-black/5 transition-all duration-500"
        >
          Clear
        </button>
        <button
          onClick={onDevelop}
          disabled={!hasMatches}
          className="h-12 px-7 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-all duration-500 shadow-diffused flex items-center gap-3 group active:translate-y-[1px] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Develop entire export
          <ArrowRight weight="bold" className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>
    </div>
  );
}

function SectionDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-4 pt-2">
      <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">{label}</span>
      <span className="flex-1 h-px bg-black/5" />
    </div>
  );
}

// ──────────────────────────────────────────────
// ModeSwitch — segmented control built on CSS transforms, no Framer
// layoutId magic. Stretches full-width on mobile (grid-cols-2 so both
// halves are equal-weight and always visible), shrinks to content on
// desktop. The dark active background is a single absolutely-positioned
// element that translates between halves — no first-paint flicker.
// ──────────────────────────────────────────────

interface ModeSwitchProps {
  mode: 'export' | 'creator';
  onChange: (m: 'export' | 'creator') => void;
  disabled?: boolean;
  layoutScope: 'mobile' | 'desktop';
}

function ModeSwitch({ mode, onChange, disabled, layoutScope }: ModeSwitchProps) {
  const isMobile = layoutScope === 'mobile';
  return (
    <div
      className={`relative ${
        isMobile ? 'grid grid-cols-2 w-full' : 'inline-grid grid-cols-2'
      } bg-white border border-black/5 rounded-full p-1 shadow-sm ${
        disabled ? 'opacity-60 pointer-events-none' : ''
      }`}
    >
      {/* Sliding background pill — pure transform, no layoutId. */}
      <span
        aria-hidden
        className="absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-dk-silver transition-transform duration-300 ease-out"
        style={{
          transform: mode === 'creator' ? 'translateX(100%)' : 'translateX(0%)',
        }}
      />

      <SegButton active={mode === 'export'} onClick={() => onChange('export')}>
        <FileArrowDown weight="light" className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">Your export</span>
      </SegButton>
      <SegButton active={mode === 'creator'} onClick={() => onChange('creator')}>
        <MagnifyingGlass weight="light" className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">Creator lookup</span>
      </SegButton>
    </div>
  );
}

function SegButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative z-10 h-10 px-3 md:px-5 rounded-full font-mono text-[10px] uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors duration-300 ${
        active ? 'text-white' : 'text-dk-silver-dim hover:text-dk-silver'
      }`}
    >
      {children}
    </button>
  );
}

// ──────────────────────────────────────────────
// StartOverButton — destructive control with two-tap confirm
// ──────────────────────────────────────────────

interface StartOverButtonProps {
  confirming: boolean;
  onRequest: () => void;
  onCancel: () => void;
  onConfirm: () => void;
  compact?: boolean;
}

function StartOverButton({ confirming, onRequest, onCancel, onConfirm, compact }: StartOverButtonProps) {
  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={onConfirm}
          className="h-10 px-4 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white border border-red-500/30 rounded-full font-mono text-[10px] uppercase tracking-[0.18em] transition-colors duration-200 active:translate-y-[1px]"
        >
          Confirm wipe
        </button>
        <button
          onClick={onCancel}
          className="h-10 px-3 text-dk-silver-dim hover:text-dk-silver font-mono text-[10px] uppercase tracking-[0.18em] transition-colors"
        >
          Cancel
        </button>
      </div>
    );
  }
  return (
    <button
      onClick={onRequest}
      title="Wipe loaded archive, snapshot, and manifest for this device"
      className={`h-10 ${
        compact ? 'px-3' : 'px-4'
      } bg-white text-dk-silver-dim hover:text-dk-silver border border-black/10 rounded-full font-mono text-[10px] uppercase tracking-[0.18em] transition-colors duration-200 flex items-center gap-2 active:translate-y-[1px]`}
    >
      <ArrowCounterClockwise weight="bold" className="w-3 h-3" />
      {!compact && 'Start over'}
    </button>
  );
}
