import { ReactNode } from 'react';
import { useUIStore } from '../../stores/useUIStore';
import { useExtractionStore } from '../../stores/useExtractionStore';
import type { ViewMode } from '../../types';
import { motion, AnimatePresence } from 'framer-motion';
import { DownloadSimple, ListDashes, ImagesSquare, Warning } from '@phosphor-icons/react';

interface NavItem {
  id: ViewMode;
  label: string;
  icon: any;
  enabled: boolean;
  pulse?: boolean;
}

export function DarkroomShell({ children }: { children: ReactNode }) {
  const { viewMode, setViewMode } = useUIStore();
  const downloaded = useExtractionStore((s) => s.downloaded);
  const failed = useExtractionStore((s) => s.failed);
  const slideshows = useExtractionStore((s) => s.slideshows);
  const phase = useExtractionStore((s) => s.phase);

  const hasImages = downloaded.length > 0;
  const hasFailed = failed.length > 0;
  const hasPipeline = slideshows.length > 0 || phase !== 'idle';
  const isProcessing = phase === 'extracting' || phase === 'paused' || phase === 'selecting-storage';

  const navItems: NavItem[] = [
    { id: 'ingest', label: 'Source', icon: DownloadSimple, enabled: true },
    { id: 'queue', label: 'Pipeline', icon: ListDashes, enabled: hasPipeline, pulse: isProcessing },
    { id: 'contact-sheet', label: 'Archive', icon: ImagesSquare, enabled: hasImages },
    { id: 'failed', label: 'Errors', icon: Warning, enabled: hasFailed },
  ];

  if (viewMode === 'polaroid') {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col md:flex-row min-h-[100dvh] w-full overflow-hidden bg-dk-bg">
      {/* Desktop Left Rail - Elegant Editorial */}
      <nav className="hidden md:flex flex-col justify-between w-1/4 min-w-[280px] max-w-[320px] border-r border-black/5 p-12 relative z-20 h-[100dvh] sticky top-0 bg-dk-bg shadow-[20px_0_40px_-15px_rgba(0,0,0,0.02)]">
        <button
          onClick={() => setViewMode('landing')}
          aria-label="Return to home"
          className="text-left group focus:outline-none"
        >
          <h1 className="font-display italic text-4xl text-dk-silver leading-none mb-3 transition-opacity duration-500 group-hover:opacity-60 group-active:translate-y-[1px]">
            Darkroom
          </h1>
          <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] transition-opacity duration-500 group-hover:opacity-60">
            Extraction Core v2.0
          </p>
        </button>

        <ul className="flex flex-col gap-6 w-full mt-24 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = viewMode === item.id;
            return (
              <li key={item.id} className="relative w-full">
                <button
                  onClick={() => item.enabled && setViewMode(item.id)}
                  disabled={!item.enabled}
                  className={`w-full flex items-center gap-4 text-left font-body text-lg transition-all duration-500 relative z-10
                    ${!item.enabled ? 'opacity-30 cursor-not-allowed' : 
                      isActive ? 'text-dk-silver font-medium' : 'text-dk-silver-dim hover:text-dk-silver'}
                  `}
                >
                  <Icon weight={isActive ? "fill" : "light"} className="w-5 h-5" />
                  <span className="flex-1">{item.label}</span>
                  {item.pulse && item.enabled && (
                    <span className="relative flex w-2 h-2" aria-label="Processing">
                      <span className="absolute inline-flex w-full h-full rounded-full bg-dk-accent opacity-75 animate-ping" />
                      <span className="relative inline-flex w-2 h-2 rounded-full bg-dk-accent" />
                    </span>
                  )}
                  {isActive && (
                    <motion.div 
                      layoutId="nav-indicator"
                      className="absolute -left-12 w-1 h-full bg-dk-accent rounded-r-full"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-[0.15em] leading-relaxed">
          Local-first architecture.<br/>All files remain on disk.
        </div>
      </nav>

      {/* Mobile Top Banner — compact strip so it doesn't compete with the
          contextual headers (StepShell, ExtractionPanel, etc.). */}
      <header className="md:hidden flex items-center justify-between px-5 pt-4 pb-2 relative z-40 bg-dk-bg">
        <button
          onClick={() => setViewMode('landing')}
          aria-label="Return to home"
          className="group focus:outline-none flex items-center gap-2"
        >
          <h1 className="font-display italic text-xl text-dk-silver leading-none transition-opacity duration-500 group-hover:opacity-60 group-active:translate-y-[1px]">
            Darkroom
          </h1>
        </button>
        <span className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-[0.2em]">
          v2.0
        </span>
      </header>

      {/* Right Content Pane */}
      <main className="flex-1 relative bg-dk-bg w-full pb-24 md:pb-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={viewMode}
            initial={{ opacity: 0, y: 10, filter: 'blur(5px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(5px)' }}
            transition={{ type: 'spring', stiffness: 100, damping: 20 }}
            className="w-full h-full"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Pill Bar - Liquid Glass */}
      <nav className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 w-[90%] max-w-sm h-16 liquid-glass rounded-[2rem] z-50 flex items-center justify-around px-2 shadow-diffused">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = viewMode === item.id;
          const isDisabled = !item.enabled;
          return (
            <button
              key={item.id}
              onClick={() => item.enabled && setViewMode(item.id)}
              disabled={isDisabled}
              aria-label={item.label}
              aria-disabled={isDisabled}
              className={`relative w-12 h-12 flex items-center justify-center rounded-full transition-all duration-500 ${
                isDisabled ? 'cursor-not-allowed' : 'active:scale-95'
              }`}
            >
              <Icon 
                weight={isActive ? "fill" : "light"} 
                className={`w-6 h-6 transition-colors duration-500 z-10 ${
                  isDisabled
                    ? 'text-dk-silver-dim/30'
                    : isActive
                      ? 'text-dk-silver'
                      : 'text-dk-silver-dim'
                }`} 
              />
              {item.pulse && item.enabled && (
                <span className="absolute top-2 right-2 flex w-1.5 h-1.5 z-20" aria-hidden>
                  <span className="absolute inline-flex w-full h-full rounded-full bg-dk-accent opacity-75 animate-ping" />
                  <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-dk-accent" />
                </span>
              )}
              {isActive && (
                <motion.div 
                  layoutId="mobile-nav-pill"
                  className="absolute inset-0 bg-white/50 rounded-full shadow-[inset_0_1px_2px_rgba(255,255,255,0.8)]"
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
