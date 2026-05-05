import { useIngestionStore } from '../../stores/useIngestionStore';
import { useExtractionStore } from '../../stores/useExtractionStore';
import { Aperture, Record } from '@phosphor-icons/react';

export function Header() {
  const { stats, status: ingestionStatus } = useIngestionStore();
  const { phase, slideshows, downloaded, failed, identifyProgress, downloadProgress } = useExtractionStore();

  return (
    <header className="h-14 bg-dk-surface/80 liquid-glass border-b border-dk-silver-dim/10 flex items-center justify-between px-4 sm:px-6 shrink-0 sticky top-0 z-40">
      {/* Logo */}
      <div className="flex items-center gap-3">
        <Aperture weight="duotone" className="text-dk-red w-5 h-5 animate-spin-slow" />
        <h1 className="font-mono text-sm font-semibold tracking-[0.2em] uppercase text-dk-silver">
          Darkroom
        </h1>
      </div>

      {/* Desktop Stats (Hidden on mobile) */}
      <div className="hidden md:flex items-center gap-8 text-xs font-mono text-dk-silver-dim">
        {ingestionStatus === 'parsed' && (
          <span><strong className="text-dk-silver font-medium">{stats.total}</strong> links</span>
        )}

        {phase !== 'idle' && (
          <>
            <span><strong className="text-dk-silver font-medium">{slideshows.length}</strong> rolls</span>
            <span><strong className="text-dk-silver font-medium">{downloaded.length}</strong> prints</span>
            {failed.length > 0 && (
              <span className="text-dk-red">{failed.length} failed</span>
            )}
          </>
        )}

        {/* Progress indicator */}
        {phase === 'identifying' && (
          <span className="text-dk-red tracking-wide">
            SCANNING {identifyProgress.current}/{identifyProgress.total}
          </span>
        )}
        {phase === 'downloading' && (
          <span className="text-dk-red tracking-wide">
            DEVELOPING {downloadProgress.current}/{downloadProgress.total}
          </span>
        )}
      </div>

      {/* Red recording light */}
      <div className="flex items-center gap-2">
        {(phase === 'identifying' || phase === 'downloading') && (
          <>
            <Record weight="fill" className="text-dk-red w-3 h-3 animate-pulse" />
            <span className="text-[10px] font-mono text-dk-red uppercase tracking-widest hidden sm:inline">
              Active
            </span>
          </>
        )}
        {phase === 'complete' && (
          <span className="text-[10px] font-mono text-emerald-500 uppercase tracking-widest flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Complete
          </span>
        )}
      </div>
    </header>
  );
}
